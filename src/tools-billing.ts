import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { ApiRequestFn } from "./api.js";

export function registerBillingTools(server: McpServer, api: ApiRequestFn): void {
  // ── Billables ─────────────────────────────────────────────────────

  server.tool("list_billables", "List billables from Command Cloud.", {
    date_option: z.string().optional().describe("Date range option (e.g. 'Today', 'ThisWeek', 'ThisMonth')"),
    start_date: z.string().optional().describe("Start date (ISO-8601)"),
    end_date: z.string().optional().describe("End date (ISO-8601)"),
    time_zone: z.string().optional().describe("Timezone for date range"),
    state: z.string().optional().describe("Filter by state: CREATED, INVOICED, RECEIVED_3RD_PARTY"),
    exclude_on_hold: z.boolean().default(false).describe("Exclude on-hold billables"),
    pick_fields: z.string().optional().describe("Comma-separated fields to return"),
    filtered_fields: z.boolean().default(false).describe("Return limited field set for performance"),
  }, async ({ date_option, start_date, end_date, time_zone, state, exclude_on_hold, pick_fields, filtered_fields }) => {
    const params: Record<string, unknown> = {};
    if (date_option) params.dateOption = date_option;
    if (start_date) params.startDate = start_date;
    if (end_date) params.endDate = end_date;
    if (time_zone) params.timeZone = time_zone;
    if (state) params.state = state;
    if (exclude_on_hold) params.excludeOnHold = exclude_on_hold;
    if (pick_fields) params.pickFields = pick_fields;
    if (filtered_fields) params.filteredFields = filtered_fields;
    const data = await api("GET", "billing", "billables", { params, toolName: "list_billables" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });

  server.tool("get_billable", "Get a single billable by ID from Command Cloud.", {
    billable_id: z.string().describe("Billable ID"),
  }, async ({ billable_id }) => {
    const data = await api("GET", "billing", `billables/${billable_id}`, { toolName: "get_billable" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });

  // ── Invoices ──────────────────────────────────────────────────────

  server.tool("list_invoices", "List invoices from Command Cloud.", {
    date_option: z.string().optional().describe("Date range option"),
    start_date: z.string().optional().describe("Start date (ISO-8601)"),
    end_date: z.string().optional().describe("End date (ISO-8601)"),
    time_zone: z.string().optional().describe("Timezone for date range"),
    filtered_fields: z.string().optional().describe("Limited field filter for performance"),
  }, async ({ date_option, start_date, end_date, time_zone, filtered_fields }) => {
    const params: Record<string, unknown> = {};
    if (date_option) params.dateOption = date_option;
    if (start_date) params.startDate = start_date;
    if (end_date) params.endDate = end_date;
    if (time_zone) params.timeZone = time_zone;
    if (filtered_fields) params.filteredFields = filtered_fields;
    const data = await api("GET", "billing", "invoices", { params, toolName: "list_invoices" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });

  server.tool("get_invoice", "Get a single invoice by ID from Command Cloud.", {
    invoice_id: z.string().describe("Invoice ID"),
  }, async ({ invoice_id }) => {
    const data = await api("GET", "billing", `invoices/${invoice_id}`, { toolName: "get_invoice" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });

  // ── Tax Codes ─────────────────────────────────────────────────────

  server.tool("list_tax_codes", "List tax codes from Command Cloud.", {
    actives_only: z.boolean().default(true).describe("Only return active records"),
  }, async ({ actives_only }) => {
    const data = await api("GET", "billing", "tax-codes", { params: { activesOnly: actives_only }, toolName: "list_tax_codes" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });

  // ── Billing Settings ──────────────────────────────────────────────

  server.tool("get_billing_settings", "Get billing settings from Command Cloud.", {}, async () => {
    const data = await api("GET", "billing", "settings", { toolName: "get_billing_settings" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });

  // ── LRR (Late Reason Reports) ─────────────────────────────────────

  server.tool("list_billing_lrr", "List billing late reason reports from Command Cloud.", {
    ids: z.string().optional().describe("Comma-separated LRR IDs"),
  }, async ({ ids }) => {
    const params: Record<string, unknown> = {};
    if (ids) params.ids = ids;
    const data = await api("GET", "billing", "lrr", { params, toolName: "list_billing_lrr" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });
}
