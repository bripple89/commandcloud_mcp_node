import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { ApiRequestFn } from "./api.js";

export function registerDispatchTools(server: McpServer, api: ApiRequestFn): void {
  // ── Orders ────────────────────────────────────────────────────────

  server.tool("list_orders", "List dispatch orders from Command Cloud.", {
    date_range: z.string().default("Today").describe("Date range: Today, Yesterday, ThisWeek, LastWeek, ThisMonth, LastMonth, Last7Days, Last30Days, Last60Days, Last90Days, ThisYear, LastYear, Custom"),
    time_zone: z.string().optional().describe("Override entity default timezone"),
    limit: z.number().default(1000).describe("Max records per page"),
    next_token: z.string().optional().describe("Pagination token for next page"),
    format: z.string().default("array").describe("Response format — 'array' or 'pagination'"),
    ids: z.string().optional().describe("Comma-separated order IDs to retrieve"),
    search_predicate_date: z.string().default("false").describe("'true' for predicate date orders"),
  }, async ({ date_range, time_zone, limit, next_token, format, ids, search_predicate_date }) => {
    const params: Record<string, unknown> = { dateRange: date_range, limit, format, searchPredicateDate: search_predicate_date };
    if (time_zone) params.timeZone = time_zone;
    if (next_token) params.nextToken = next_token;
    if (ids) params.ids = ids;
    const data = await api("GET", "dispatch", "orders", { params, toolName: "list_orders" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });

  server.tool("get_order", "Get a single dispatch order by ID from Command Cloud.", {
    order_id: z.string().describe("Order ID"),
  }, async ({ order_id }) => {
    const data = await api("GET", "dispatch", `orders/${order_id}`, { toolName: "get_order" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });

  // ── Tickets ───────────────────────────────────────────────────────

  server.tool("list_tickets", "List dispatch tickets from Command Cloud.", {
    dispatch_date: z.string().optional().describe("Dispatch date (ISO-8601)"),
    start_date: z.string().optional().describe("Start date for range search"),
    end_date: z.string().optional().describe("End date for range search"),
    location_ids: z.string().optional().describe("Comma-separated location IDs"),
    pick_fields: z.string().optional().describe("Comma-separated fields to return"),
    expand: z.string().optional().describe("Expand options (e.g. 'customerStatus')"),
    ids: z.string().optional().describe("Comma-separated ticket IDs"),
    modified_since: z.string().optional().describe("ISO-8601 datetime filter"),
    modified_before: z.string().optional().describe("ISO-8601 datetime filter"),
    search_predicate_date: z.string().optional().describe("'true' or 'false'"),
  }, async ({ dispatch_date, start_date, end_date, location_ids, pick_fields, expand, ids, modified_since, modified_before, search_predicate_date }) => {
    const params: Record<string, unknown> = {};
    if (dispatch_date) params.dispatchDate = dispatch_date;
    if (start_date) params.startDate = start_date;
    if (end_date) params.endDate = end_date;
    if (location_ids) params.locationIds = location_ids;
    if (pick_fields) params.pickFields = pick_fields;
    if (expand) params.expand = expand;
    if (ids) params.ids = ids;
    if (modified_since) params.modifiedSince = modified_since;
    if (modified_before) params.modifiedBefore = modified_before;
    if (search_predicate_date) params.searchPredicateDate = search_predicate_date;
    const data = await api("GET", "dispatch", "tickets", { params, toolName: "list_tickets" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });

  server.tool("get_ticket", "Get a single dispatch ticket by ID from Command Cloud.", {
    ticket_id: z.string().describe("Ticket ID"),
  }, async ({ ticket_id }) => {
    const data = await api("GET", "dispatch", `tickets/${ticket_id}`, { toolName: "get_ticket" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });

  // ── Jobs ──────────────────────────────────────────────────────────

  server.tool("list_jobs", "List dispatch jobs from Command Cloud.", {
    date_option: z.string().default("Today").describe("Date range option"),
    time_zone: z.string().optional().describe("Override entity default timezone"),
    limit: z.number().default(1000).describe("Max records per page"),
    next_token: z.string().optional().describe("Pagination token"),
    format: z.string().default("array").describe("'array' or 'pagination'"),
    date_field: z.string().optional().describe("'startDateTime' or 'endDateTime'"),
    ids: z.string().optional().describe("Comma-separated job IDs"),
  }, async ({ date_option, time_zone, limit, next_token, format, date_field, ids }) => {
    const params: Record<string, unknown> = { dateOption: date_option, limit, format };
    if (time_zone) params.timeZone = time_zone;
    if (next_token) params.nextToken = next_token;
    if (date_field) params.dateField = date_field;
    if (ids) params.ids = ids;
    const data = await api("GET", "dispatch", "jobs", { params, toolName: "list_jobs" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });

  server.tool("get_job", "Get a single dispatch job by ID from Command Cloud.", {
    job_id: z.string().describe("Job ID"),
  }, async ({ job_id }) => {
    const data = await api("GET", "dispatch", `jobs/${job_id}`, { toolName: "get_job" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });

  // ── Alerts ────────────────────────────────────────────────────────

  server.tool("list_alerts", "List active dispatch alerts from Command Cloud.", {}, async () => {
    const data = await api("GET", "dispatch", "alerts", { toolName: "list_alerts" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });

  server.tool("dismiss_alert", "Dismiss a dispatch alert by ID.", {
    alert_id: z.string().describe("Alert ID"),
  }, async ({ alert_id }) => {
    const data = await api("POST", "dispatch", `alerts/${alert_id}/dismiss`, { toolName: "dismiss_alert" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });

  // ── Batch Results ─────────────────────────────────────────────────

  server.tool("list_batch_results", "List batch results from Command Cloud.", {
    ids: z.string().optional().describe("Comma-separated batch result IDs"),
    start_date: z.string().optional().describe("Start date (ISO-8601)"),
    end_date: z.string().optional().describe("End date (ISO-8601)"),
  }, async ({ ids, start_date, end_date }) => {
    const params: Record<string, unknown> = {};
    if (ids) params.ids = ids;
    if (start_date) params.startDate = start_date;
    if (end_date) params.endDate = end_date;
    const data = await api("GET", "dispatch", "batch-results", { params, toolName: "list_batch_results" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });

  // ── Order Requests ────────────────────────────────────────────────

  server.tool("list_order_requests", "List order requests (customer-placed orders) from Command Cloud.", {
    date_range: z.string().default("Today").describe("Date range option"),
    ids: z.string().optional().describe("Comma-separated order request IDs"),
  }, async ({ date_range, ids }) => {
    const params: Record<string, unknown> = { dateRange: date_range };
    if (ids) params.ids = ids;
    const data = await api("GET", "dispatch", "order-requests", { params, toolName: "list_order_requests" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });

  // ── Order History ─────────────────────────────────────────────────

  server.tool("list_order_history", "List order history from Command Cloud.", {
    ids: z.string().optional().describe("Comma-separated order IDs"),
    date_range: z.string().default("Today").describe("Date range option"),
  }, async ({ ids, date_range }) => {
    const params: Record<string, unknown> = { dateRange: date_range };
    if (ids) params.ids = ids;
    const data = await api("GET", "dispatch", "order-history", { params, toolName: "list_order_history" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });

  // ── Loads ─────────────────────────────────────────────────────────

  server.tool("list_loads", "List loads from Command Cloud.", {
    date_range: z.string().default("Today").describe("Date range option"),
    ids: z.string().optional().describe("Comma-separated load IDs"),
  }, async ({ date_range, ids }) => {
    const params: Record<string, unknown> = { dateRange: date_range };
    if (ids) params.ids = ids;
    const data = await api("GET", "dispatch", "loads", { params, toolName: "list_loads" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });

  // ── Quotes ────────────────────────────────────────────────────────

  server.tool("list_quotes", "List quotes from Command Cloud.", {
    ids: z.string().optional().describe("Comma-separated quote IDs"),
    pick_fields: z.string().optional().describe("Comma-separated fields to return"),
  }, async ({ ids, pick_fields }) => {
    const params: Record<string, unknown> = {};
    if (ids) params.ids = ids;
    if (pick_fields) params.pickFields = pick_fields;
    const data = await api("GET", "dispatch", "quotes", { params, toolName: "list_quotes" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });

  // ── Test Results ──────────────────────────────────────────────────

  server.tool("list_test_results", "List QC test results from Command Cloud.", {
    ids: z.string().optional().describe("Comma-separated test result IDs"),
  }, async ({ ids }) => {
    const params: Record<string, unknown> = {};
    if (ids) params.ids = ids;
    const data = await api("GET", "dispatch", "test-results", { params, toolName: "list_test_results" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });

  // ── Customer Scorecards ───────────────────────────────────────────

  server.tool("get_customer_scorecard", "Get a customer's dispatch scorecard from Command Cloud.", {
    customer_id: z.string().describe("Customer ID (CRN)"),
  }, async ({ customer_id }) => {
    const data = await api("GET", "dispatch", `customers/${customer_id}/scorecard`, { toolName: "get_customer_scorecard" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });
}
