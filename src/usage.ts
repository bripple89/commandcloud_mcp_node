/**
 * Session usage tracker — monitors API calls, response sizes, and estimated token consumption.
 *
 * Provides real-time visibility into:
 * - Total API calls and characters transferred
 * - Per-tool call counts and response sizes
 * - Estimated LLM token cost from response data
 * - Response truncation events
 *
 * All data is in-memory only and resets when the server restarts.
 */

const CHARS_PER_TOKEN = 4;
const DEFAULT_MAX_RESPONSE_CHARS = 200_000;

interface ToolCallRecord {
  toolName: string;
  timestamp: number;
  responseChars: number;
  wasTruncated: boolean;
}

interface ToolStats {
  calls: number;
  chars: number;
  truncated: number;
  est_tokens?: number;
}

export class UsageTracker {
  maxResponseChars: number;
  private calls: ToolCallRecord[] = [];
  private startedAt = Date.now();

  constructor(maxResponseChars = DEFAULT_MAX_RESPONSE_CHARS) {
    this.maxResponseChars = maxResponseChars;
  }

  record(toolName: string, responseChars: number, wasTruncated: boolean): void {
    this.calls.push({
      toolName,
      timestamp: Date.now(),
      responseChars,
      wasTruncated,
    });
  }

  truncateResponse(data: unknown, toolName: string): unknown {
    const raw = JSON.stringify(data);
    const originalChars = raw.length;
    let wasTruncated = false;
    let result = data;

    if (originalChars > this.maxResponseChars) {
      wasTruncated = true;

      if (data && typeof data === "object" && !Array.isArray(data)) {
        const obj = data as Record<string, unknown>;
        let truncated = false;

        for (const key of Object.keys(obj)) {
          const val = obj[key];
          if (Array.isArray(val) && val.length > 10) {
            const fullCount = val.length;
            let lo = 1;
            let hi = fullCount;

            while (lo < hi) {
              const mid = Math.floor((lo + hi) / 2);
              const test = { ...obj, [key]: val.slice(0, mid) };
              if (JSON.stringify(test).length <= this.maxResponseChars) {
                lo = mid + 1;
              } else {
                hi = mid;
              }
            }

            const keep = Math.max(1, lo - 1);
            result = {
              ...obj,
              [key]: val.slice(0, keep),
              _truncated: {
                field: key,
                returned: keep,
                total: fullCount,
                message: `Response truncated to ${keep}/${fullCount} records. Use pickFields or date filters to reduce payload.`,
              },
            };
            truncated = true;
            break;
          }
        }

        if (!truncated) {
          const truncatedJson = raw.slice(0, this.maxResponseChars);
          result = {
            _truncated_raw: truncatedJson,
            _truncated: {
              original_chars: originalChars,
              returned_chars: this.maxResponseChars,
              message:
                "Response exceeded size limit and was truncated. Use pickFields or filters to reduce payload.",
            },
          };
        }
      }
    }

    const recount = wasTruncated ? JSON.stringify(result).length : originalChars;
    this.record(toolName, recount, wasTruncated);
    return result;
  }

  summary(): Record<string, unknown> {
    if (this.calls.length === 0) {
      return {
        session_duration_minutes: Math.round(((Date.now() - this.startedAt) / 60_000) * 10) / 10,
        total_api_calls: 0,
        total_response_chars: 0,
        estimated_response_tokens: 0,
        truncation_events: 0,
        tool_breakdown: {},
      };
    }

    const totalChars = this.calls.reduce((sum, c) => sum + c.responseChars, 0);
    const truncations = this.calls.filter((c) => c.wasTruncated).length;

    const toolStats: Record<string, ToolStats> = {};
    for (const c of this.calls) {
      let entry = toolStats[c.toolName];
      if (!entry) {
        entry = { calls: 0, chars: 0, truncated: 0 };
        toolStats[c.toolName] = entry;
      }
      entry.calls++;
      entry.chars += c.responseChars;
      if (c.wasTruncated) entry.truncated++;
    }

    for (const stats of Object.values(toolStats)) {
      stats.est_tokens = Math.floor(stats.chars / CHARS_PER_TOKEN);
    }

    const sortedTools = Object.fromEntries(
      Object.entries(toolStats).sort(([, a], [, b]) => b.chars - a.chars)
    );

    return {
      session_duration_minutes: Math.round(((Date.now() - this.startedAt) / 60_000) * 10) / 10,
      total_api_calls: this.calls.length,
      total_response_chars: totalChars,
      estimated_response_tokens: Math.floor(totalChars / CHARS_PER_TOKEN),
      estimated_schema_tokens_per_request: 7_700,
      truncation_events: truncations,
      max_response_chars: this.maxResponseChars,
      tool_breakdown: sortedTools,
    };
  }
}
