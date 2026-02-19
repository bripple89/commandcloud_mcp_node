#!/usr/bin/env node

/**
 * Command Cloud MCP Server (Node.js / TypeScript)
 *
 * MCP server wrapping Command Cloud v4 REST APIs — Setup, Dispatch,
 * Billing, Supply, and Telematics services.
 *
 * Two-step authentication:
 *   Step 1: Client credentials (clientId, clientSecret, apiScopeRef) → Refresh Token
 *   Step 2: Refresh Token → Access Token (used for all API calls)
 *
 * Startup modes:
 *   A. Provide COMMAND_CLOUD_REFRESH_TOKEN (skip Step 1, start at Step 2)
 *   B. Provide COMMAND_CLOUD_CLIENT_ID/SECRET/API_SCOPE_REF (full flow from Step 1)
 *
 * Always required: COMMAND_CLOUD_ENTITY_REF and COMMAND_CLOUD_API_KEY
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

import { CommandCloudAuth } from "./auth.js";
import { UsageTracker } from "./usage.js";
import { createApiRequest } from "./api.js";
import { registerSetupTools } from "./tools-setup.js";
import { registerDispatchTools } from "./tools-dispatch.js";
import { registerBillingTools } from "./tools-billing.js";
import { registerSupplyTools } from "./tools-supply.js";
import { registerTelematicsTools } from "./tools-telematics.js";

function requireEnv(key: string): string {
  const val = process.env[key];
  if (!val) {
    console.error(`[server] Missing required environment variable: ${key}`);
    process.exit(1);
  }
  return val;
}

const BASE_URL =
  process.env.COMMAND_CLOUD_BASE_URL ?? "https://api.us.commandalkon.io/v4/services";
const entityRef = requireEnv("COMMAND_CLOUD_ENTITY_REF");
const apiKey = requireEnv("COMMAND_CLOUD_API_KEY");

const hasRefreshToken = !!process.env.COMMAND_CLOUD_REFRESH_TOKEN;
const hasClientCreds =
  !!process.env.COMMAND_CLOUD_CLIENT_ID &&
  !!process.env.COMMAND_CLOUD_CLIENT_SECRET &&
  !!process.env.COMMAND_CLOUD_API_SCOPE_REF;

if (!hasRefreshToken && !hasClientCreds) {
  console.error(
    "[server] Must provide either COMMAND_CLOUD_REFRESH_TOKEN (direct token mode) " +
      "or all of COMMAND_CLOUD_CLIENT_ID, COMMAND_CLOUD_CLIENT_SECRET, " +
      "COMMAND_CLOUD_API_SCOPE_REF (client credentials mode). " +
      "See .env.example for configuration."
  );
  process.exit(1);
}

async function main(): Promise<void> {
  const server = new McpServer({
    name: "Command Cloud",
    version: "1.0.0",
  });

  const auth = new CommandCloudAuth({
    baseUrl: BASE_URL,
    entityRef,
    apiKey,
    accessToken: process.env.COMMAND_CLOUD_ACCESS_TOKEN,
    refreshToken: process.env.COMMAND_CLOUD_REFRESH_TOKEN,
    clientId: process.env.COMMAND_CLOUD_CLIENT_ID,
    clientSecret: process.env.COMMAND_CLOUD_CLIENT_SECRET,
    apiScopeRef: process.env.COMMAND_CLOUD_API_SCOPE_REF,
  });
  await auth.initialize();

  const maxResponseChars = parseInt(process.env.MAX_RESPONSE_CHARS ?? "200000", 10);
  const tracker = new UsageTracker(maxResponseChars);
  const api = createApiRequest(BASE_URL, auth, tracker);

  registerSetupTools(server, api);
  registerDispatchTools(server, api);
  registerBillingTools(server, api);
  registerSupplyTools(server, api);
  registerTelematicsTools(server, api);

  // ── Monitoring Tools ────────────────────────────────────────────

  server.tool(
    "cloud_auth_status",
    "Check authentication health — token expiry, login/refresh counts, auth mode.",
    {},
    async () => {
      const data = auth.auditSummary();
      return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
    }
  );

  server.tool(
    "cloud_usage",
    "Session usage report — API call counts, response sizes, estimated token consumption.",
    {},
    async () => {
      const data = tracker.summary();
      return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
    }
  );

  server.tool(
    "cloud_set_max_response",
    "Change the maximum response size (in characters) for the current session. Default 200,000 chars (~50K tokens). Range: 5,000–400,000.",
    { max_chars: z.number().min(5000).describe("Maximum response size in characters") },
    async ({ max_chars }) => {
      const old = tracker.maxResponseChars;
      tracker.maxResponseChars = max_chars;
      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify({
              previous_limit: old,
              new_limit: max_chars,
              estimated_max_tokens: Math.floor(max_chars / 4),
            }),
          },
        ],
      };
    }
  );

  // ── Start Server ────────────────────────────────────────────────

  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("[server] Command Cloud MCP Server running on stdio");

  const shutdown = async () => {
    console.error("[server] Shutting down...");
    await server.close();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err: unknown) => {
  console.error("[server] Fatal error:", err);
  process.exit(1);
});
