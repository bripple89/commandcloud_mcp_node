import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { ApiRequestFn } from "./api.js";

export function registerSetupTools(server: McpServer, api: ApiRequestFn): void {
  // ── Customers ─────────────────────────────────────────────────────

  server.tool(
    "list_customers",
    "List customers from Command Cloud Setup.",
    {
      actives_only: z.boolean().default(true).describe("Only return active records"),
      customer_type: z.string().default("ALL").describe("CUSTOMER, PROJECT, or ALL"),
      pick_fields: z.string().optional().describe("Comma-separated field names to return"),
      ids: z.string().optional().describe("Comma-separated IDs to filter by"),
      modified_since: z.string().optional().describe("ISO-8601 datetime — only records modified after this"),
      modified_before: z.string().optional().describe("ISO-8601 datetime — only records modified before this"),
    },
    async ({ actives_only, customer_type, pick_fields, ids, modified_since, modified_before }) => {
      const params: Record<string, unknown> = { activesOnly: actives_only, customerType: customer_type };
      if (pick_fields) params.pickFields = pick_fields;
      if (ids) params.ids = ids;
      if (modified_since) params.modifiedSince = modified_since;
      if (modified_before) params.modifiedBefore = modified_before;
      const data = await api("GET", "setup", "customers", { params, toolName: "list_customers" });
      return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
    }
  );

  server.tool("get_customer", "Get a single customer by ID from Command Cloud.", {
    customer_id: z.string().describe("Customer ID (CRN)"),
  }, async ({ customer_id }) => {
    const data = await api("GET", "setup", `customers/${customer_id}`, { toolName: "get_customer" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });

  // ── Products ──────────────────────────────────────────────────────

  server.tool("list_products", "List products (mix designs, aggregates, etc.) from Command Cloud.", {
    actives_only: z.boolean().default(true).describe("Only return active records"),
    order_requests_only: z.boolean().default(false).describe("Only saleable products"),
    pick_fields: z.string().optional().describe("Comma-separated fields to return"),
    expand: z.string().optional().describe("Expand options: legalEntityRefs, pricingProfiles, etc."),
    ids: z.string().optional().describe("Comma-separated IDs to filter by"),
    modified_since: z.string().optional().describe("ISO-8601 datetime filter"),
    modified_before: z.string().optional().describe("ISO-8601 datetime filter"),
  }, async ({ actives_only, order_requests_only, pick_fields, expand, ids, modified_since, modified_before }) => {
    const params: Record<string, unknown> = { activesOnly: actives_only, orderRequestsOnly: order_requests_only };
    if (pick_fields) params.pickFields = pick_fields;
    if (expand) params.expand = expand;
    if (ids) params.ids = ids;
    if (modified_since) params.modifiedSince = modified_since;
    if (modified_before) params.modifiedBefore = modified_before;
    const data = await api("GET", "setup", "products", { params, toolName: "list_products" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });

  server.tool("get_product", "Get a single product by ID from Command Cloud.", {
    product_id: z.string().describe("Product ID"),
  }, async ({ product_id }) => {
    const data = await api("GET", "setup", `products/${product_id}`, { toolName: "get_product" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });

  // ── Locations ─────────────────────────────────────────────────────

  server.tool("list_locations", "List locations (plants, yards, offices) from Command Cloud.", {
    actives_only: z.boolean().default(true).describe("Only return active records"),
    inventory_only: z.boolean().default(false).describe("Only locations where trackInventory is YES"),
    is_dispatch_location: z.boolean().optional().describe("True for dispatch locations only"),
    expand: z.string().optional().describe("Expand options"),
    ids: z.string().optional().describe("Comma-separated IDs to filter by"),
    modified_since: z.string().optional().describe("ISO-8601 datetime filter"),
    modified_before: z.string().optional().describe("ISO-8601 datetime filter"),
  }, async ({ actives_only, inventory_only, is_dispatch_location, expand, ids, modified_since, modified_before }) => {
    const params: Record<string, unknown> = { activesOnly: actives_only };
    if (inventory_only) params.inventoryOnly = inventory_only;
    if (is_dispatch_location !== undefined) params.isDispatchLocation = is_dispatch_location;
    if (expand) params.expand = expand;
    if (ids) params.ids = ids;
    if (modified_since) params.modifiedSince = modified_since;
    if (modified_before) params.modifiedBefore = modified_before;
    const data = await api("GET", "setup", "locations", { params, toolName: "list_locations" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });

  server.tool("get_location", "Get a single location by ID from Command Cloud.", {
    location_id: z.string().describe("Location ID"),
  }, async ({ location_id }) => {
    const data = await api("GET", "setup", `locations/${location_id}`, { toolName: "get_location" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });

  // ── Mixes ─────────────────────────────────────────────────────────

  server.tool("list_mixes", "List mix designs from Command Cloud.", {
    actives_only: z.boolean().default(true).describe("Only return active records"),
    location_ids: z.string().optional().describe("Comma-separated location IDs to filter by"),
    pick_fields: z.string().optional().describe("Comma-separated fields to return"),
    ids: z.string().optional().describe("Comma-separated IDs to filter by"),
    modified_since: z.string().optional().describe("ISO-8601 datetime filter"),
    modified_before: z.string().optional().describe("ISO-8601 datetime filter"),
  }, async ({ actives_only, location_ids, pick_fields, ids, modified_since, modified_before }) => {
    const params: Record<string, unknown> = { activesOnly: actives_only };
    if (location_ids) params.locationIds = location_ids;
    if (pick_fields) params.pickFields = pick_fields;
    if (ids) params.ids = ids;
    if (modified_since) params.modifiedSince = modified_since;
    if (modified_before) params.modifiedBefore = modified_before;
    const data = await api("GET", "setup", "mixes", { params, toolName: "list_mixes" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });

  server.tool("get_mix", "Get a single mix design by ID from Command Cloud.", {
    mix_id: z.string().describe("Mix ID"),
  }, async ({ mix_id }) => {
    const data = await api("GET", "setup", `mixes/${mix_id}`, { toolName: "get_mix" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });

  // ── Drivers ───────────────────────────────────────────────────────

  server.tool("list_drivers", "List drivers from Command Cloud.", {
    actives_only: z.boolean().default(true).describe("Only return active records"),
    ids: z.string().optional().describe("Comma-separated IDs to filter by"),
    modified_since: z.string().optional().describe("ISO-8601 datetime filter"),
    modified_before: z.string().optional().describe("ISO-8601 datetime filter"),
  }, async ({ actives_only, ids, modified_since, modified_before }) => {
    const params: Record<string, unknown> = { activesOnly: actives_only };
    if (ids) params.ids = ids;
    if (modified_since) params.modifiedSince = modified_since;
    if (modified_before) params.modifiedBefore = modified_before;
    const data = await api("GET", "setup", "drivers", { params, toolName: "list_drivers" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });

  // ── Vehicles ──────────────────────────────────────────────────────

  server.tool("list_vehicles", "List vehicles (trucks, mixers, pumps) from Command Cloud.", {
    actives_only: z.boolean().default(true).describe("Only return active records"),
    ids: z.string().optional().describe("Comma-separated IDs to filter by"),
    modified_since: z.string().optional().describe("ISO-8601 datetime filter"),
    modified_before: z.string().optional().describe("ISO-8601 datetime filter"),
  }, async ({ actives_only, ids, modified_since, modified_before }) => {
    const params: Record<string, unknown> = { activesOnly: actives_only };
    if (ids) params.ids = ids;
    if (modified_since) params.modifiedSince = modified_since;
    if (modified_before) params.modifiedBefore = modified_before;
    const data = await api("GET", "setup", "vehicles", { params, toolName: "list_vehicles" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });

  // ── Price Books ───────────────────────────────────────────────────

  server.tool("list_price_books", "List price books from Command Cloud.", {
    actives_only: z.boolean().default(true).describe("Only return active records"),
    pick_fields: z.string().optional().describe("Comma-separated fields to return"),
    ids: z.string().optional().describe("Comma-separated IDs to filter by"),
    modified_since: z.string().optional().describe("ISO-8601 datetime filter"),
    modified_before: z.string().optional().describe("ISO-8601 datetime filter"),
  }, async ({ actives_only, pick_fields, ids, modified_since, modified_before }) => {
    const params: Record<string, unknown> = { activesOnly: actives_only };
    if (pick_fields) params.pickFields = pick_fields;
    if (ids) params.ids = ids;
    if (modified_since) params.modifiedSince = modified_since;
    if (modified_before) params.modifiedBefore = modified_before;
    const data = await api("GET", "setup", "price-books", { params, toolName: "list_price_books" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });

  // ── Price Adjustments ─────────────────────────────────────────────

  server.tool("list_price_adjustments", "List price adjustments (surcharges, discounts) from Command Cloud.", {
    actives_only: z.boolean().default(true).describe("Only return active records"),
    pick_fields: z.string().optional().describe("Comma-separated fields to return"),
    ids: z.string().optional().describe("Comma-separated IDs to filter by"),
  }, async ({ actives_only, pick_fields, ids }) => {
    const params: Record<string, unknown> = { activesOnly: actives_only };
    if (pick_fields) params.pickFields = pick_fields;
    if (ids) params.ids = ids;
    const data = await api("GET", "setup", "price-adjustments", { params, toolName: "list_price_adjustments" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });

  // ── Payment Terms ─────────────────────────────────────────────────

  server.tool("list_payment_terms", "List payment terms from Command Cloud.", {
    actives_only: z.boolean().default(true).describe("Only return active records"),
    ids: z.string().optional().describe("Comma-separated IDs to filter by"),
    include_deleted: z.boolean().default(false).describe("Include deleted items"),
  }, async ({ actives_only, ids, include_deleted }) => {
    const params: Record<string, unknown> = { activesOnly: actives_only };
    if (ids) params.ids = ids;
    if (include_deleted) params.includeDeleted = include_deleted;
    const data = await api("GET", "setup", "payment-terms", { params, toolName: "list_payment_terms" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });

  // ── Payment Methods ───────────────────────────────────────────────

  server.tool("list_payment_methods", "List payment methods from Command Cloud.", {
    actives_only: z.boolean().default(true).describe("Only return active records"),
  }, async ({ actives_only }) => {
    const data = await api("GET", "setup", "payment-methods", { params: { activesOnly: actives_only }, toolName: "list_payment_methods" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });

  // ── Contacts ──────────────────────────────────────────────────────

  server.tool("list_contacts", "List contacts from Command Cloud.", {
    actives_only: z.boolean().default(true).describe("Only return active records"),
    ids: z.string().optional().describe("Comma-separated IDs to filter by"),
    modified_since: z.string().optional().describe("ISO-8601 datetime filter"),
    modified_before: z.string().optional().describe("ISO-8601 datetime filter"),
  }, async ({ actives_only, ids, modified_since, modified_before }) => {
    const params: Record<string, unknown> = { activesOnly: actives_only };
    if (ids) params.ids = ids;
    if (modified_since) params.modifiedSince = modified_since;
    if (modified_before) params.modifiedBefore = modified_before;
    const data = await api("GET", "setup", "contacts", { params, toolName: "list_contacts" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });

  // ── Projects ──────────────────────────────────────────────────────

  server.tool("list_projects", "List projects from Command Cloud.", {
    actives_only: z.boolean().default(true).describe("Only return active records"),
    pick_fields: z.string().optional().describe("Comma-separated fields to return"),
    ids: z.string().optional().describe("Comma-separated IDs to filter by"),
    modified_since: z.string().optional().describe("ISO-8601 datetime filter"),
    modified_before: z.string().optional().describe("ISO-8601 datetime filter"),
  }, async ({ actives_only, pick_fields, ids, modified_since, modified_before }) => {
    const params: Record<string, unknown> = { activesOnly: actives_only };
    if (pick_fields) params.pickFields = pick_fields;
    if (ids) params.ids = ids;
    if (modified_since) params.modifiedSince = modified_since;
    if (modified_before) params.modifiedBefore = modified_before;
    const data = await api("GET", "setup", "projects", { params, toolName: "list_projects" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });

  // ── Carriers ──────────────────────────────────────────────────────

  server.tool("list_carriers", "List carriers (hauling companies) from Command Cloud.", {
    actives_only: z.boolean().default(true).describe("Only return active records"),
    ids: z.string().optional().describe("Comma-separated IDs to filter by"),
  }, async ({ actives_only, ids }) => {
    const params: Record<string, unknown> = { activesOnly: actives_only };
    if (ids) params.ids = ids;
    const data = await api("GET", "setup", "carriers", { params, toolName: "list_carriers" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });

  // ── Entities ──────────────────────────────────────────────────────

  server.tool("list_entities", "List all entities (business units) from Command Cloud.", {}, async () => {
    const data = await api("GET", "setup", "entities", { toolName: "list_entities" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });

  // ── Users ─────────────────────────────────────────────────────────

  server.tool("list_users", "List users from Command Cloud.", {
    actives_only: z.boolean().default(true).describe("Only return active records"),
    ids: z.string().optional().describe("Comma-separated IDs to filter by"),
  }, async ({ actives_only, ids }) => {
    const params: Record<string, unknown> = { activesOnly: actives_only };
    if (ids) params.ids = ids;
    const data = await api("GET", "setup", "users", { params, toolName: "list_users" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });

  // ── Product Attribute Lookups ─────────────────────────────────────

  const simpleLookup = (name: string, description: string, path: string) => {
    server.tool(name, description, {
      actives_only: z.boolean().default(true).describe("Only return active records"),
    }, async ({ actives_only }) => {
      const data = await api("GET", "setup", path, { params: { activesOnly: actives_only }, toolName: name });
      return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
    });
  };

  simpleLookup("list_product_types", "List product types from Command Cloud.", "product-types");
  simpleLookup("list_product_strengths", "List product strengths (PSI ratings) from Command Cloud.", "product-strengths");
  simpleLookup("list_product_slumps", "List product slumps from Command Cloud.", "product-slumps");
  simpleLookup("list_concrete_classes", "List concrete classes from Command Cloud.", "concrete-classes");
  simpleLookup("list_product_groups", "List product groups from Command Cloud.", "product-groups");
  simpleLookup("list_cancel_reasons", "List order cancel reasons from Command Cloud.", "cancel-reasons");
  simpleLookup("list_shipping_methods", "List shipping methods from Command Cloud.", "shipping-methods");
  simpleLookup("list_unloading_methods", "List unloading methods from Command Cloud.", "unloading-methods");
  simpleLookup("list_work_types", "List work types from Command Cloud.", "work-types");
  simpleLookup("list_market_segments", "List market segments from Command Cloud.", "market-segments");
  simpleLookup("list_sales_channels", "List sales channels from Command Cloud.", "sales-channels");
  simpleLookup("list_credit_codes", "List credit codes from Command Cloud.", "credit-codes");
  simpleLookup("list_accounting_periods", "List accounting periods from Command Cloud.", "accounting-periods");
  simpleLookup("list_trailers", "List trailers from Command Cloud.", "trailers");
  simpleLookup("list_load_stations", "List load stations from Command Cloud.", "load-stations");

  // ── Vendors ───────────────────────────────────────────────────────

  server.tool("list_vendors", "List vendors (suppliers) from Command Cloud.", {
    actives_only: z.boolean().default(true).describe("Only return active records"),
    ids: z.string().optional().describe("Comma-separated IDs to filter by"),
  }, async ({ actives_only, ids }) => {
    const params: Record<string, unknown> = { activesOnly: actives_only };
    if (ids) params.ids = ids;
    const data = await api("GET", "setup", "vendors", { params, toolName: "list_vendors" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });

  // ── Prospects ─────────────────────────────────────────────────────

  server.tool("list_prospects", "List prospects from Command Cloud.", {
    actives_only: z.boolean().default(true).describe("Only return active records"),
    ids: z.string().optional().describe("Comma-separated IDs to filter by"),
  }, async ({ actives_only, ids }) => {
    const params: Record<string, unknown> = { activesOnly: actives_only };
    if (ids) params.ids = ids;
    const data = await api("GET", "setup", "prospects", { params, toolName: "list_prospects" });
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
  });
}
