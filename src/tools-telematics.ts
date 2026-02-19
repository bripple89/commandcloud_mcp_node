import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { ApiRequestFn } from "./api.js";

const dateRangeSchema = {
  start_date: z.string().optional().describe("Start date (ISO-8601)"),
  end_date: z.string().optional().describe("End date (ISO-8601)"),
  ids: z.string().optional().describe("Comma-separated event IDs"),
};

export function registerTelematicsTools(server: McpServer, api: ApiRequestFn): void {
  const registerDateRangeTool = (
    name: string,
    description: string,
    path: string
  ) => {
    server.tool(name, description, dateRangeSchema, async ({ start_date, end_date, ids }) => {
      const params: Record<string, unknown> = {};
      if (start_date) params.startDate = start_date;
      if (end_date) params.endDate = end_date;
      if (ids) params.ids = ids;
      const data = await api("GET", "telematics", path, { params, toolName: name });
      return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
    });
  };

  registerDateRangeTool("list_alert_events", "List telematics alert events from Command Cloud.", "alert-events");
  registerDateRangeTool("list_driver_events", "List driver events (check-in, check-out, etc.) from Command Cloud.", "driver-event");
  registerDateRangeTool("list_location_events", "List vehicle location (GPS) events from Command Cloud.", "location-events");
  registerDateRangeTool("list_status_events", "List vehicle status events from Command Cloud.", "status-events");
}
