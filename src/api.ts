/**
 * Authenticated HTTP client for Command Cloud v4 APIs.
 *
 * Handles automatic token refresh on 401, response tracking, and truncation.
 */

import { CommandCloudAuth } from "./auth.js";
import { UsageTracker } from "./usage.js";

const API_REQUEST_TIMEOUT_MS = 60_000;

export type ApiRequestFn = (
  method: string,
  service: string,
  path: string,
  options?: { params?: Record<string, unknown>; body?: Record<string, unknown>; toolName?: string }
) => Promise<unknown>;

export function createApiRequest(
  baseUrl: string,
  auth: CommandCloudAuth,
  tracker: UsageTracker
): ApiRequestFn {
  return async (method, service, path, options = {}) => {
    const { params, body, toolName } = options;
    const toolLabel = toolName ?? `${service}/${path}`;

    const url = new URL(`${baseUrl}/${service}/${auth.entityRef}/${path}`);
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        if (v !== undefined && v !== null) {
          url.searchParams.set(k, String(v));
        }
      }
    }

    console.error(`[api] ${method} ${service}/${path}`);
    const headers = await auth.getHeaders();

    let response = await fetch(url.toString(), {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(API_REQUEST_TIMEOUT_MS),
    });

    if (response.status === 401) {
      console.error("[api] Got 401 — refreshing tokens...");
      await auth.handle401();
      const freshHeaders = await auth.getHeaders();
      response = await fetch(url.toString(), {
        method,
        headers: freshHeaders,
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(API_REQUEST_TIMEOUT_MS),
      });
    }

    if (!response.ok) {
      throw new Error(
        `Client error '${response.status} ${response.statusText}' for url '${url.toString()}'`
      );
    }

    if (response.status === 204) {
      const result = { status: "success", message: "No content" };
      tracker.record(toolLabel, 30, false);
      return result;
    }

    const data: unknown = await response.json();
    return tracker.truncateResponse(data, toolLabel);
  };
}
