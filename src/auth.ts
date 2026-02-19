/**
 * Command Cloud OAuth Authentication — Two-Step Flow
 *
 * Step 1 (Login):  POST clientId/clientSecret/apiScopeRef → Refresh Token
 * Step 2 (Refresh): GET  with refresh token                → Access Token
 *
 * When the access token expires (~1 hour), Step 2 repeats automatically.
 * When the refresh token expires (~24 hours), Step 1 repeats automatically.
 *
 * Supports two startup modes:
 *   A. Direct Token — provide pre-issued refresh_token (and optionally access_token)
 *   B. Client Credentials — provide clientId/clientSecret/apiScopeRef to run Step 1
 */

const TOKEN_REFRESH_BUFFER_SECONDS = 300;
const DEFAULT_ACCESS_TOKEN_LIFETIME = 3600;
const DEFAULT_REFRESH_TOKEN_LIFETIME = 86400;
const AUTH_REQUEST_TIMEOUT_MS = 30_000;

export interface AuthConfig {
  baseUrl: string;
  entityRef: string;
  apiKey: string;
  accessToken?: string;
  refreshToken?: string;
  clientId?: string;
  clientSecret?: string;
  apiScopeRef?: string;
}

export class CommandCloudAuth {
  readonly entityRef: string;
  private readonly baseUrl: string;
  private readonly apiKey: string;

  private readonly clientId?: string;
  private readonly clientSecret?: string;
  private readonly apiScopeRef?: string;
  private readonly canLogin: boolean;

  private accessToken: string | null = null;
  private refreshToken: string | null = null;
  private accessTokenExpiresAt: number | null = null;
  private refreshTokenExpiresAt: number | null = null;
  private loginCount = 0;
  private refreshCount = 0;
  private authMode = "none";

  private readonly initRefreshToken?: string;
  private readonly initAccessToken?: string;

  private refreshPromise: Promise<void> | null = null;

  constructor(config: AuthConfig) {
    this.baseUrl = config.baseUrl;
    this.entityRef = config.entityRef;
    this.apiKey = config.apiKey;
    this.clientId = config.clientId;
    this.clientSecret = config.clientSecret;
    this.apiScopeRef = config.apiScopeRef;
    this.canLogin = !!(config.clientId && config.clientSecret && config.apiScopeRef);
    this.initRefreshToken = config.refreshToken;
    this.initAccessToken = config.accessToken;
  }

  /** Prevent JSON.stringify from ever exposing credentials or tokens. */
  toJSON(): Record<string, unknown> {
    return this.auditSummary();
  }

  async initialize(): Promise<void> {
    if (this.initRefreshToken) {
      this.refreshToken = this.initRefreshToken;
      this.refreshTokenExpiresAt = Date.now() / 1000 + DEFAULT_REFRESH_TOKEN_LIFETIME;
      this.authMode = "direct_token";

      if (this.initAccessToken) {
        this.accessToken = this.initAccessToken;
        this.accessTokenExpiresAt = Date.now() / 1000 + DEFAULT_ACCESS_TOKEN_LIFETIME;
        console.error(
          `[auth] Using direct tokens (access + refresh). Access token assumed valid for ${DEFAULT_ACCESS_TOKEN_LIFETIME}s.`
        );
      } else {
        console.error("[auth] Have refresh token, obtaining access token (Step 2)...");
        await this.obtainAccessToken();
      }
    } else if (this.canLogin) {
      this.authMode = "client_credentials";
      await this.fullLogin();
    } else {
      throw new Error(
        "Must provide either COMMAND_CLOUD_REFRESH_TOKEN (direct token mode) " +
          "or all of COMMAND_CLOUD_CLIENT_ID, COMMAND_CLOUD_CLIENT_SECRET, " +
          "COMMAND_CLOUD_API_SCOPE_REF (client credentials mode)."
      );
    }
  }

  // ── Step 1: Login (client credentials → refresh token) ──────────────

  private async fullLogin(): Promise<void> {
    await this.obtainRefreshToken();
    await this.obtainAccessToken();
  }

  private async obtainRefreshToken(): Promise<void> {
    if (!this.canLogin || !this.clientId || !this.clientSecret || !this.apiScopeRef) {
      throw new Error("Client credentials not configured — cannot perform login (Step 1)");
    }

    const url = `${this.baseUrl}/authnz/${this.entityRef}/api/login`;
    console.error("[auth] Step 1: Authenticating with client credentials...");

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "x-api-key": this.apiKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        clientId: this.clientId,
        clientSecret: this.clientSecret,
        apiScopeRef: this.apiScopeRef,
      }),
      signal: AbortSignal.timeout(AUTH_REQUEST_TIMEOUT_MS),
    });

    if (!response.ok) {
      throw new Error(`Step 1 login failed: ${response.status} ${response.statusText}`);
    }

    const data = (await response.json()) as Record<string, unknown>;
    const rawRefresh = (data.refresh_token ?? data.refreshToken ?? data.token) as
      | string
      | undefined;
    if (!rawRefresh) {
      throw new Error(
        `Login response missing refresh token. Keys: ${Object.keys(data).join(", ")}`
      );
    }

    this.refreshToken = rawRefresh;
    const expiresIn = Number(data.expires_in ?? data.expiresIn ?? DEFAULT_REFRESH_TOKEN_LIFETIME);
    this.refreshTokenExpiresAt = Date.now() / 1000 + expiresIn;
    this.loginCount++;

    console.error(
      `[auth] Step 1 complete (login #${this.loginCount}). Refresh token valid until ${new Date(this.refreshTokenExpiresAt * 1000).toISOString()}`
    );
  }

  // ── Step 2: Refresh (refresh token → access token) ──────────────────

  private async obtainAccessToken(): Promise<void> {
    if (!this.refreshToken) {
      throw new Error("No refresh token available — cannot obtain access token (Step 2)");
    }

    const url = `${this.baseUrl}/authnz/${this.entityRef}/api/tokens/refresh-access-token`;
    console.error("[auth] Step 2: Obtaining access token from refresh token...");

    let response = await fetch(url, {
      method: "GET",
      headers: {
        "x-api-key": this.apiKey,
        Authorization: `Bearer ${this.refreshToken}`,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(AUTH_REQUEST_TIMEOUT_MS),
    });

    if (response.status === 401 || response.status === 403) {
      if (this.canLogin) {
        console.error("[auth] Refresh token expired. Re-running full login (Step 1 + 2)...");
        await this.obtainRefreshToken();
        response = await fetch(url, {
          method: "GET",
          headers: {
            "x-api-key": this.apiKey,
            Authorization: `Bearer ${this.refreshToken}`,
            Accept: "application/json",
          },
          signal: AbortSignal.timeout(AUTH_REQUEST_TIMEOUT_MS),
        });
        if (!response.ok) {
          throw new Error(`Step 2 retry failed: ${response.status} ${response.statusText}`);
        }
      } else {
        throw new Error(
          "Refresh token expired and no client credentials configured for re-login. " +
            "Provide a new COMMAND_CLOUD_REFRESH_TOKEN or configure client credentials."
        );
      }
    } else if (!response.ok) {
      throw new Error(`Step 2 failed: ${response.status} ${response.statusText}`);
    }

    const data = (await response.json()) as Record<string, unknown>;
    const rawAccess = (data.access_token ?? data.accessToken ?? data.token) as
      | string
      | undefined;
    if (!rawAccess) {
      throw new Error(
        `Refresh response missing access token. Keys: ${Object.keys(data).join(", ")}`
      );
    }

    this.accessToken = rawAccess;
    const expiresIn = Number(data.expires_in ?? data.expiresIn ?? DEFAULT_ACCESS_TOKEN_LIFETIME);
    this.accessTokenExpiresAt = Date.now() / 1000 + expiresIn;
    this.refreshCount++;

    console.error(
      `[auth] Step 2 complete (refresh #${this.refreshCount}). Access token valid until ${new Date(this.accessTokenExpiresAt * 1000).toISOString()}`
    );
  }

  // ── Auto-refresh (called before API requests) ───────────────────────

  async ensureValidToken(): Promise<void> {
    if (
      this.accessTokenExpiresAt &&
      Date.now() / 1000 < this.accessTokenExpiresAt - TOKEN_REFRESH_BUFFER_SECONDS
    ) {
      return;
    }

    if (this.refreshPromise) {
      await this.refreshPromise;
      return;
    }

    this.refreshPromise = (async () => {
      try {
        console.error("[auth] Access token expiring, refreshing (Step 2)...");
        await this.obtainAccessToken();
      } catch {
        if (this.canLogin) {
          console.error("[auth] Step 2 failed, attempting full re-login (Step 1 + 2)...");
          await this.fullLogin();
        } else {
          throw new Error("Token refresh failed and no client credentials available for re-login.");
        }
      }
    })();

    try {
      await this.refreshPromise;
    } finally {
      this.refreshPromise = null;
    }
  }

  async handle401(): Promise<void> {
    if (this.refreshPromise) {
      await this.refreshPromise;
      return;
    }

    this.refreshPromise = (async () => {
      try {
        console.error("[auth] Received 401 — forcing token refresh (Step 2)...");
        await this.obtainAccessToken();
      } catch {
        if (this.canLogin) {
          console.error("[auth] Step 2 failed after 401, attempting full re-login...");
          await this.fullLogin();
        } else {
          throw new Error("Token refresh failed after 401 and no client credentials available.");
        }
      }
    })();

    try {
      await this.refreshPromise;
    } finally {
      this.refreshPromise = null;
    }
  }

  async getHeaders(): Promise<Record<string, string>> {
    await this.ensureValidToken();
    return {
      "x-api-key": this.apiKey,
      Authorization: `Bearer ${this.accessToken}`,
      Accept: "application/json",
      "Content-Type": "application/json",
    };
  }

  // ── Status / monitoring ─────────────────────────────────────────────

  get isAuthenticated(): boolean {
    return this.accessToken !== null;
  }

  get accessSecondsRemaining(): number | null {
    if (this.accessTokenExpiresAt === null) return null;
    return Math.max(0, this.accessTokenExpiresAt - Date.now() / 1000);
  }

  get refreshSecondsRemaining(): number | null {
    if (this.refreshTokenExpiresAt === null) return null;
    return Math.max(0, this.refreshTokenExpiresAt - Date.now() / 1000);
  }

  auditSummary(): Record<string, unknown> {
    return {
      authenticated: this.isAuthenticated,
      auth_mode: this.authMode,
      has_refresh_token: this.refreshToken !== null,
      can_login: this.canLogin,
      access_token_expires_at_utc: this.accessTokenExpiresAt
        ? new Date(this.accessTokenExpiresAt * 1000).toISOString()
        : null,
      access_token_seconds_remaining:
        this.accessSecondsRemaining !== null ? Math.round(this.accessSecondsRemaining) : null,
      refresh_token_expires_at_utc: this.refreshTokenExpiresAt
        ? new Date(this.refreshTokenExpiresAt * 1000).toISOString()
        : null,
      refresh_token_seconds_remaining:
        this.refreshSecondsRemaining !== null ? Math.round(this.refreshSecondsRemaining) : null,
      total_logins_step1: this.loginCount,
      total_refreshes_step2: this.refreshCount,
    };
  }
}
