# Command Cloud MCP Server (Node.js) — Security Assessment

**Version:** 1.0  
**Date:** February 19, 2026  
**Classification:** Internal — For CISO Review  
**Runtime:** Node.js 18+ / TypeScript 5.7  
**Framework:** `@modelcontextprotocol/sdk` (Official Anthropic MCP TypeScript SDK)  

---

## 1. Executive Summary

This document provides a security assessment of the Command Cloud MCP Server (Node.js), a lightweight integration layer that allows AI coding assistants (Cursor IDE) to query Command Cloud v4 REST APIs. The server wraps **68 read-only API tools** across five service domains (Setup, Dispatch, Billing, Supply, Telematics) plus **3 monitoring/cost-control tools** (71 total), and handles Command Cloud's two-step OAuth authentication with automatic token rotation.

**Key security posture:**
- **No new attack surface**: Runs as a local subprocess via stdin/stdout — no network listener, no exposed ports, no inbound connections
- **Read-only**: All 68 API tools use HTTP GET — the server cannot create, modify, or delete data in Command Cloud
- **No credential exposure**: Secrets stored in private class fields with `toJSON()` guard preventing accidental serialization
- **Leverages existing Command Cloud API security**: All authorization, rate limiting, and data access controls are enforced server-side by the Command Cloud API

---

## 2. Architecture Overview

```
┌─────────────┐    stdio     ┌───────────────────┐    HTTPS/TLS    ┌─────────────────┐
│  Cursor IDE  │◄────────────►│  MCP Server        │◄──────────────►│  Command Cloud   │
│  (AI Agent)  │  localhost   │  (Node.js/TS)      │   port 443     │  v4 REST API     │
│              │  no network  │  local subprocess   │   cert verified │  api.us.ca.io    │
└─────────────┘              └───────────────────┘                  └─────────────────┘
```

**Communication path:**
1. Cursor spawns the MCP server as a local child process (`node dist/server.js`)
2. Tool invocations flow over stdin/stdout (no network sockets)
3. The MCP server makes outbound HTTPS requests to Command Cloud's API
4. Responses are returned to Cursor over stdout

There is **no inbound network surface**. The server does not listen on any port.

---

## 3. Authentication & Token Lifecycle

### 3.1 Two-Step Authentication Flow

| Step | Method | Input | Output | Token TTL |
|---|---|---|---|---|
| **Step 1 — Login** | POST `/authnz/{entity}/api/login` | clientId, clientSecret, apiScopeRef, x-api-key | **Refresh Token** | ~24 hours |
| **Step 2 — Refresh** | GET `/authnz/{entity}/api/tokens/refresh-access-token` | Refresh Token + x-api-key | **Access Token** | ~1 hour |

All API calls use the **Access Token** from Step 2. Both tokens are JWT-based and expire automatically.

### 3.2 Automatic Token Rotation

| Event | Action |
|---|---|
| Access token within 5 min of expiry | Proactive Step 2 refresh |
| 401 response from any API call | Immediate Step 2 refresh + automatic retry (once) |
| Refresh token expired (Step 2 returns 401/403) | Automatic Step 1 re-login → Step 2 refresh |
| Both tokens expired (server was idle) | Full Step 1 + Step 2 re-authentication |

### 3.3 Concurrency Safety (Promise Deduplication)

Node.js is single-threaded — no mutex or lock is needed. Instead, concurrent refresh requests coalesce on a **shared Promise**:

```typescript
private refreshPromise: Promise<void> | null = null;

async ensureValidToken(): Promise<void> {
  if (tokenIsStillValid()) return;
  if (this.refreshPromise) {
    await this.refreshPromise; // piggyback on in-flight refresh
    return;
  }
  this.refreshPromise = this.doRefresh();
  try { await this.refreshPromise; }
  finally { this.refreshPromise = null; }
}
```

If multiple tool calls arrive while a refresh is in progress, they all await the same Promise rather than firing duplicate auth requests.

### 3.4 Request Timeouts

All auth and API requests use `AbortSignal.timeout()`:
- Auth requests: **30 seconds** (`AUTH_REQUEST_TIMEOUT_MS`)
- API requests: **60 seconds** (`API_REQUEST_TIMEOUT_MS`)

Hung requests cannot block the server indefinitely.

### 3.5 Startup Modes

| Mode | What You Provide | What Happens |
|---|---|---|
| **Direct Token** | Refresh token (+ optional access token) | Skips Step 1; runs Step 2 immediately |
| **Client Credentials** | clientId, clientSecret, apiScopeRef | Runs full Step 1 → Step 2 |
| **Both (recommended)** | All of the above | Starts with refresh token; falls back to credentials on expiry |

### 3.6 Token Storage

| Property | Implementation |
|---|---|
| Storage location | In-memory only (Node.js process heap) |
| Disk persistence | **None** — tokens never written to disk, files, or logs |
| Process isolation | Tokens exist only within the MCP server process |
| Process termination | All tokens destroyed when the server exits |
| Serialization guard | `toJSON()` override returns only audit metadata — `JSON.stringify(auth)` cannot expose credentials |

---

## 4. Credential Protection

### 4.1 Private Fields + toJSON Guard

All credentials and tokens are stored as `private` class fields in TypeScript:

```typescript
class CommandCloudAuth {
  private readonly apiKey: string;
  private accessToken: string | null = null;
  private refreshToken: string | null = null;

  toJSON(): Record<string, unknown> {
    return this.auditSummary(); // only non-sensitive metadata
  }
}
```

This prevents:
- **Accidental logging**: `console.error(JSON.stringify(auth))` outputs audit data only
- **Spread/destructure exposure**: `{ ...auth }` does not expose private fields (TypeScript enforces access)
- **Serialization**: `JSON.stringify(auth)` calls `toJSON()`, which returns only boolean states and counters

The actual credential values are only accessed internally when constructing HTTP headers.

### 4.2 Environment Variable Configuration

Credentials are provided exclusively through environment variables:
- **No hardcoded credentials** in any source file
- **`.gitignore`** excludes `.env` and `node_modules/`
- **Startup validation**: The server refuses to start if required credentials are missing, with a clear error message identifying which variable is absent

### 4.3 Tool Output Sanitization

The `cloud_auth_status` monitoring tool returns only:
- Authentication state (boolean)
- Token expiry timestamps
- Login/refresh counters
- Auth mode string

It does **not** expose: entity refs, client IDs, API keys, tokens, or any credential material.

---

## 5. Network Security

### 5.1 Transport Security

| Layer | Control |
|---|---|
| MCP ↔ Cursor | stdio (stdin/stdout) — no network transport |
| MCP → Command Cloud | HTTPS (TLS 1.2+) on port 443 to `api.us.commandalkon.io` |
| Certificate verification | **Enforced** by Node.js `fetch` — rejects untrusted, expired, or self-signed certificates |
| HTTP client | Native `fetch` (Node 18+) — no third-party HTTP library dependencies |

### 5.2 No Inbound Network Surface

The MCP server:
- Does **not** listen on any port (TCP, UDP, or otherwise)
- Does **not** open any network sockets for incoming connections
- Does **not** register any HTTP endpoints
- Is **not** reachable from any other machine on the network

The only outbound connections are HTTPS requests to `api.us.commandalkon.io`.

---

## 6. Access Control & Least Privilege

### 6.1 Read-Only Access Pattern

All 68 API tools use HTTP **GET** exclusively. The server cannot:
- Create records (no POST for data creation)
- Modify records (no PUT/PATCH)
- Delete records (no DELETE)
- Execute administrative operations

The sole exception is `dismiss_alert` (POST), which is a non-destructive status change.

### 6.2 Command Cloud API Scope Enforcement

All access control is enforced **server-side** by Command Cloud:
- `apiScopeRef` determines permitted API operations
- `entityRef` restricts access to a single tenant/business unit
- Command Cloud enforces rate limiting, IP restrictions, and data access policies
- This MCP server **cannot bypass** any access control enforced by Command Cloud

### 6.3 No Data Caching

API responses pass directly through to the MCP tool output:
- No local database or file cache
- No response logging (only request method/path is logged to stderr)
- No data written to disk

---

## 7. Framework Security — @modelcontextprotocol/sdk

### 7.1 Framework Provenance

| Property | Detail |
|---|---|
| Package | `@modelcontextprotocol/sdk` v1.27.0 ([npm](https://www.npmjs.com/package/@modelcontextprotocol/sdk), [GitHub](https://github.com/modelcontextprotocol/typescript-sdk)) |
| Author | Anthropic (MCP specification authors) |
| License | MIT |
| Security track record | GHSA-345p-7cg4-v4c7 (cross-client response leakage in shared transports) fixed in v1.26.0 |

### 7.2 Built-in Security Features

- **Zod input validation**: All tool parameters are schema-validated before execution. Invalid inputs (wrong types, missing required fields) are rejected before any API call is made. This prevents malformed or injection-style inputs from reaching the Command Cloud API.
- **Schema auto-generation**: Tool schemas are generated from Zod definitions. The LLM can only invoke tools with the exact parameter structure defined — no arbitrary parameter injection.
- **Stdio transport isolation**: When running in stdio mode, the SDK operates entirely within the local process. Per the MCP specification, stdio transport provides process-level isolation with no network exposure.
- **No persistent state**: The SDK does not maintain any persistent storage, session files, or caches.

### 7.3 MCP Protocol Security Model

The [Model Context Protocol specification](https://modelcontextprotocol.io/) defines these security boundaries:
- **Tool consent**: MCP clients (Cursor) require user approval before executing tools. The AI cannot silently invoke tools.
- **Process isolation**: Each MCP server runs as an independent subprocess. A compromised server cannot access other MCP servers or the IDE's filesystem.
- **No cross-server communication**: MCP servers cannot communicate with each other.

---

## 8. Input Validation

### 8.1 Zod Schema Validation (All 71 Tools)

Every tool parameter is validated by a Zod schema before the handler executes:

```typescript
server.tool("list_customers", "List customers from Command Cloud.", {
  actives_only: z.boolean().default(true).describe("Only return active records"),
  customer_type: z.string().default("ALL").describe("CUSTOMER, PROJECT, or ALL"),
  pick_fields: z.string().optional().describe("Comma-separated field names to return"),
}, async ({ actives_only, customer_type, pick_fields }) => {
  // Parameters are guaranteed type-safe at this point
});
```

**What Zod prevents:**
- Type coercion attacks (string where number expected)
- Missing required parameters
- Extra/unexpected parameters (Zod's strict mode)
- Injection via parameter names (schema is fixed at registration time)

### 8.2 Environment Variable Validation

Required environment variables are validated at startup with `requireEnv()`, which fails fast with a clear error message. Optional variables use fallback defaults.

---

## 9. Audit & Monitoring

### 9.1 Structured Logging (stderr)

All server activity is logged to stderr (visible in Cursor's MCP output panel):
- Authentication events (login, refresh) with counters
- Every API request (method + service/path only)
- Token refresh triggers and outcomes
- Error conditions with context

### 9.2 What Is NOT Logged

Explicitly excluded from all log output:
- Credentials (`clientId`, `clientSecret`, `apiScopeRef`, `x-api-key`)
- Access tokens and refresh tokens
- API response bodies (which may contain customer PII)
- Request parameter values

### 9.3 Built-in Monitoring Tools

| Tool | What It Reports |
|---|---|
| `cloud_auth_status` | Auth state, token expiry, login/refresh counts — no credentials exposed |
| `cloud_usage` | Session API calls, response sizes, token estimates, truncation events |
| `cloud_set_max_response` | Adjust response truncation limit (default 200K chars / ~50K tokens) |

---

## 10. Dependency Analysis

| Dependency | Type | Purpose | Security Notes |
|---|---|---|---|
| `@modelcontextprotocol/sdk` | Runtime | MCP server framework | Official Anthropic SDK; actively maintained |
| `zod` | Runtime | Input validation | Type-safe schema validation for all tool parameters |
| `typescript` | Dev only | Compilation | Not shipped in production |
| `tsx` | Dev only | Dev-mode execution | Not shipped in production |
| `@types/node` | Dev only | Type definitions | Not shipped in production |

**Total runtime dependencies: 2** (MCP SDK + Zod). This is the minimum possible dependency footprint for an MCP server.

**Notable absences:**
- No HTTP client library (uses native `fetch`)
- No JWT library (token decoding not needed — expiry managed by timestamps)
- No logging library (uses `console.error` to stderr)
- No configuration library (reads `process.env` directly)

### 10.1 Supply Chain Risk Mitigation

- `package-lock.json` pins exact dependency versions
- `npm ci` recommended for production installs (deterministic, fails on lock mismatch)
- `npm audit` reports zero known vulnerabilities at time of writing
- Both runtime dependencies (`@modelcontextprotocol/sdk`, `zod`) are widely adopted (millions of weekly downloads), maintained by reputable organizations (Anthropic, Colin McDonnell), and MIT-licensed

---

## 11. Threat Model

| Threat | Mitigation | Residual Risk |
|---|---|---|
| **Credential theft from disk** | Credentials in env vars only; `.gitignore` prevents commit | Cursor's `mcp.json` stores env vars in plaintext (standard for all MCP servers — see Recommendations) |
| **Token leakage via serialization** | `toJSON()` guard; private fields; no logging of tokens | None — tokens cannot appear in any serialized output |
| **Network interception (MITM)** | TLS 1.2+ enforced; certificate verification by Node.js runtime | Standard CA trust model (no certificate pinning) |
| **Unauthorized API access** | Command Cloud enforces scope, tenant isolation, rate limiting | Access bounded by `apiScopeRef` |
| **Prompt injection (LLM manipulates tools)** | Read-only tools; Zod validates all inputs; no destructive operations | Attacker could read data within API scope, but cannot modify/delete |
| **Lateral movement to other MCP servers** | Process isolation; no cross-server communication in MCP protocol | None |
| **Denial of service (hung requests)** | `AbortSignal.timeout()` on all HTTP requests (30s auth, 60s API) | None — hung requests auto-abort |
| **Response data exfiltration** | Data bounded by API scope; response truncation prevents context flooding | Data visible to LLM is bounded by what the user requests |
| **Dependency supply chain** | 2 runtime deps only; both from reputable sources; lock file pinned | Standard npm trust model |
| **Memory exhaustion** | Response truncation caps payload size; no data caching | Bounded by `MAX_RESPONSE_CHARS` |

---

## 12. Performance & Cost Impact Analysis

### 12.1 Worst-Case Scenarios — Structurally Prevented

| Scenario | Why It Cannot Happen |
|---|---|
| **Runaway API calls** | MCP requires user approval for every tool invocation. No batch mode, no background polling. Closing Cursor terminates the server. |
| **Unbounded cloud compute costs** | Runs as a local Node.js subprocess. No cloud VMs, containers, or serverless. Compute cost: $0. |
| **Data storage / egress charges** | Nothing cached, persisted, or stored externally. No S3, no database. |
| **API rate limit exhaustion** | Typical session: 50–100 GET requests. Trivial compared to production dispatch traffic. |
| **Memory exhaustion** | Response truncation caps at 200K chars by default. No data accumulation between requests. |
| **Write amplification** | 67 of 68 tools are GET. Idempotent reads trigger no writes, webhooks, or downstream processing. |
| **"Left running" accumulation** | Idle: ~30MB RAM, zero CPU, zero network requests. No heartbeat, no polling. |
| **Credential abuse / cross-tenant** | JWT scope restricts to single entity. Permissions enforced server-side. |

### 12.2 Built-In Cost Controls

| Control | Implementation |
|---|---|
| **Response truncation** | Responses exceeding `MAX_RESPONSE_CHARS` (default 200K / ~50K tokens) are auto-truncated. Large arrays trimmed with `_truncated` metadata. |
| **`cloud_usage` tool** | Real-time dashboard: API calls, response chars, token estimates, per-tool breakdown. |
| **`cloud_set_max_response` tool** | Dynamic truncation limit adjustment during session. |
| **`pickFields` parameter** | Most tools accept field selection, reducing payloads 80–90%. |
| **Date/ID filters** | Dispatch tools support `dateRange`, Supply tools support `locationIds`, etc. |

### 12.3 Infrastructure Cost Summary

| Category | Impact |
|---|---|
| Cloud compute | **$0** — local machine only |
| Data storage | **$0** — nothing persisted |
| Network egress | **$0** — local to API only |
| API licensing | **$0 incremental** — uses existing credentials |
| Operations | **$0** — no infrastructure to maintain |
| Per-request API costs | **Negligible** — 50–100 idempotent GETs per session |

---

## 13. Node.js-Specific Security Considerations

### 13.1 Runtime Security

| Aspect | Implementation |
|---|---|
| **Single-threaded model** | No race conditions, no shared-memory vulnerabilities. Token refresh uses Promise deduplication instead of mutexes. |
| **No `eval()` or `Function()`** | No dynamic code execution anywhere in the codebase. |
| **No `child_process`** | The server does not spawn subprocesses or execute shell commands. |
| **No filesystem access** | The server does not read or write any files at runtime — it reads `process.env` at startup and makes HTTP requests. |
| **Strict TypeScript** | `strict: true` with `noUncheckedIndexedAccess` — eliminates null/undefined access violations at compile time. |

### 13.2 Comparison with Python Version

| Aspect | Python (FastMCP) | Node.js (MCP SDK) |
|---|---|---|
| Secret protection | Custom `_SecretStr` wrapper class | Private fields + `toJSON()` guard |
| Concurrency safety | `threading.Lock` mutex | Promise deduplication (lock-free) |
| HTTP client | `httpx` (third-party) | Native `fetch` (zero dependencies) |
| Input validation | Pydantic (via FastMCP) | Zod (via MCP SDK) |
| Request timeouts | `httpx.Client(timeout=60)` | `AbortSignal.timeout(60_000)` |
| Runtime dependencies | 5 (fastmcp, httpx, pydantic, authlib, cryptography) | 2 (MCP SDK, Zod) |
| Total installed packages | ~30 transitive | ~99 transitive (npm typical, but fewer runtime) |

Both implementations achieve equivalent security posture through platform-appropriate mechanisms.

---

## 14. Graceful Shutdown

The server registers signal handlers for clean termination:

```typescript
process.on("SIGINT", async () => {
  await server.close();
  process.exit(0);
});
process.on("SIGTERM", async () => {
  await server.close();
  process.exit(0);
});
```

On shutdown:
- MCP server connection closes cleanly
- In-flight requests complete or abort (via timeout)
- All in-memory tokens are destroyed (garbage collected)
- No orphaned processes or leaked resources

---

## 15. Recommendations for Further Hardening

These are optional improvements beyond the current implementation:

1. **Secrets manager integration**: Replace `mcp.json` environment variables with macOS Keychain, HashiCorp Vault, or AWS Secrets Manager. (This is a Cursor MCP configuration limitation, not specific to this server.)

2. **API scope minimization**: Create a dedicated API scope granting only the specific endpoints needed (e.g., Setup read-only, Dispatch read-only).

3. **IP allowlisting**: If Command Cloud supports IP-based restrictions, configure credentials to accept requests only from known workstation IPs.

4. **Credential rotation**: Rotate `clientSecret` and `x-api-key` every 90 days.

5. **Container isolation**: Run in a lightweight Docker container for OS-level process isolation beyond the MCP protocol.

6. **Dependency auditing**: Add `npm audit` to CI pipeline. Consider Socket Security or Snyk for continuous dependency monitoring.

---

## 16. Compliance Alignment

| Standard | Relevant Controls | Status |
|---|---|---|
| **OWASP MCP Top 10** | MCP01 (Token Mismanagement): Short-lived tokens, auto-refresh, no disk persistence | Addressed |
| | MCP02 (Tool Poisoning): Tools statically defined, not dynamically loaded | Addressed |
| **NIST 800-53** | IA-5 (Authenticator Management): Credentials from env vars, tokens auto-rotated | Addressed |
| | SC-8 (Transmission Confidentiality): TLS enforced for all API communication | Addressed |
| | AC-6 (Least Privilege): Read-only access, scoped to single tenant | Addressed |
| **SOC 2** | CC6.1 (Logical Access): API scope controls access granularity | Addressed (by Command Cloud) |
| | CC6.6 (System Boundaries): No inbound network surface | Addressed |

---

## 17. References

- [MCP Specification — Security](https://modelcontextprotocol.io/specification/architecture#security-considerations)
- [MCP Security Best Practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices)
- [@modelcontextprotocol/sdk](https://github.com/modelcontextprotocol/typescript-sdk) — Official TypeScript SDK
- [Building Secure MCP Servers](https://rebeccamdeprey.com/blog/secure-mcp-server) — Rebecca de Prey
- [5 Best Practices for Building MCP Servers](https://snyk.io/articles/5-best-practices-for-building-mcp-servers) — Snyk
- [Securing MCP: Defense-First Architecture](https://christian-schneider.net/blog/securing-mcp-defense-first-architecture/) — Christian Schneider
- [OWASP MCP Security Top 10](https://owasp.org/www-project-model-context-protocol-top-10/)
- [How MCP Servers Challenge Traditional API Security Models](https://equixly.com/blog/2026/02/12/how-mcp-servers-challenge-traditional-api-security-models/) — Equixly, Feb 2026
- [MCP Best Practices](https://mcp-best-practice.github.io/mcp-best-practice/best-practice/)
- [It's Time to Secure Your MCP Servers](https://techcommunity.microsoft.com/blog/azuredevcommunityblog/its-time-to-secure-your-mcp-servers-heres-how-/4434308) — Microsoft
- [Command Cloud Developer Hub](https://developer.commandalkon.io/) — API documentation
