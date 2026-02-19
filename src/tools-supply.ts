import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { ApiRequestFn } from "./api.js";

export function registerSupplyTools(server: McpServer, api: ApiRequestFn): void {
  // ── Inventory Balances ────────────────────────────────────────────

  server.tool("list_inventory_balances", "List current inventory balances from Command Cloud.", {
    location_ids: z.string().optional().describe("Comma-separated location IDs"),
    ids: z.string().optional().describe("Comma-separated balance IDs"),
  }, async ({ location_ids, ids }) => {
    const params: Record<string, unknown> = {};
    if (location_ids) params.locationIds = location_ids;
    if (ids) params.ids = ids;
    const data = await api("GET", "supply", "inventory-balance", { params, toolName: "list_inventory_balances" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });

  server.tool("list_inventory_balance_history", "List inventory balance history from Command Cloud.", {
    location_ids: z.string().optional().describe("Comma-separated location IDs"),
    start_date: z.string().optional().describe("Start date (ISO-8601)"),
    end_date: z.string().optional().describe("End date (ISO-8601)"),
  }, async ({ location_ids, start_date, end_date }) => {
    const params: Record<string, unknown> = {};
    if (location_ids) params.locationIds = location_ids;
    if (start_date) params.startDate = start_date;
    if (end_date) params.endDate = end_date;
    const data = await api("GET", "supply", "inventory-balance-history", { params, toolName: "list_inventory_balance_history" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });

  // ── Inventory Transactions ────────────────────────────────────────

  server.tool("list_inventory_transactions", "List inventory transactions from Command Cloud.", {
    location_ids: z.string().optional().describe("Comma-separated location IDs"),
    ids: z.string().optional().describe("Comma-separated transaction IDs"),
  }, async ({ location_ids, ids }) => {
    const params: Record<string, unknown> = {};
    if (location_ids) params.locationIds = location_ids;
    if (ids) params.ids = ids;
    const data = await api("GET", "supply", "inventory-transaction", { params, toolName: "list_inventory_transactions" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });

  server.tool("list_inventory_transaction_history", "List inventory transaction history from Command Cloud.", {
    location_ids: z.string().optional().describe("Comma-separated location IDs"),
    start_date: z.string().optional().describe("Start date (ISO-8601)"),
    end_date: z.string().optional().describe("End date (ISO-8601)"),
  }, async ({ location_ids, start_date, end_date }) => {
    const params: Record<string, unknown> = {};
    if (location_ids) params.locationIds = location_ids;
    if (start_date) params.startDate = start_date;
    if (end_date) params.endDate = end_date;
    const data = await api("GET", "supply", "inventory-transaction-history", { params, toolName: "list_inventory_transaction_history" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });

  // ── Inventory Demand ──────────────────────────────────────────────

  server.tool("list_inventory_demand", "List inventory demand (forecasted consumption) from Command Cloud.", {
    location_ids: z.string().optional().describe("Comma-separated location IDs"),
    ids: z.string().optional().describe("Comma-separated demand IDs"),
  }, async ({ location_ids, ids }) => {
    const params: Record<string, unknown> = {};
    if (location_ids) params.locationIds = location_ids;
    if (ids) params.ids = ids;
    const data = await api("GET", "supply", "inventory-demand", { params, toolName: "list_inventory_demand" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });

  // ── Ticket Inventory Status ───────────────────────────────────────

  server.tool("list_ticket_inventory_status", "List ticket inventory statuses from Command Cloud.", {
    ids: z.string().optional().describe("Comma-separated status IDs"),
  }, async ({ ids }) => {
    const params: Record<string, unknown> = {};
    if (ids) params.ids = ids;
    const data = await api("GET", "supply", "ticket-inventory-status", { params, toolName: "list_ticket_inventory_status" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });
}
