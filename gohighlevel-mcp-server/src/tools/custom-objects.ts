import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { apiRequest, getLocationId, formatTextResponse, truncateIfNeeded } from "../services/api-client.js";
import { CHARACTER_LIMIT, DEFAULT_LIMIT } from "../constants.js";

export function registerCustomObjectTools(server: McpServer): void {
  server.registerTool(
    "ghl_list_custom_objects",
    {
      title: "List GoHighLevel Custom Objects",
      description: `List all custom object schemas in a location.

Args:
  - locationId (string, optional): Location ID (defaults to configured)

Returns: List of custom object schemas with key, name, and field definitions.`,
      inputSchema: {
        locationId: z.string().optional().describe("Location ID (defaults to configured)"),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (params) => {
      const locId = params.locationId || getLocationId();
      const data = await apiRequest<unknown>(`/locations/${locId}/objects`);
      const text = truncateIfNeeded(formatTextResponse(data), CHARACTER_LIMIT);
      return { content: [{ type: "text" as const, text }] };
    }
  );

  server.registerTool(
    "ghl_get_custom_object",
    {
      title: "Get GoHighLevel Custom Object Schema",
      description: `Get a single custom object schema by key.

Args:
  - objectKey (string): Custom object key/identifier
  - locationId (string, optional): Location ID (defaults to configured)

Returns: Custom object schema details including fields and configuration.`,
      inputSchema: {
        objectKey: z.string().min(1).describe("Custom object key"),
        locationId: z.string().optional().describe("Location ID (defaults to configured)"),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (params) => {
      const locId = params.locationId || getLocationId();
      const data = await apiRequest<unknown>(`/locations/${locId}/objects/${params.objectKey}`);
      return {
        content: [{ type: "text" as const, text: formatTextResponse(data) }],
      };
    }
  );

  server.registerTool(
    "ghl_create_custom_object",
    {
      title: "Create GoHighLevel Custom Object",
      description: `Create a new custom object schema.

Args:
  - key (string): Unique key for the custom object (lowercase, no spaces)
  - name (string): Display name
  - description (string, optional): Description of the custom object
  - locationId (string, optional): Location ID (defaults to configured)
  - labels (object, optional): Singular and plural labels
  - fields (array, optional): Array of field definitions

Returns: The created custom object schema.`,
      inputSchema: {
        key: z.string().min(1).describe("Unique key (lowercase, no spaces)"),
        name: z.string().min(1).describe("Display name"),
        description: z.string().optional().describe("Description"),
        locationId: z.string().optional().describe("Location ID (defaults to configured)"),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: true,
      },
    },
    async (params) => {
      const locId = params.locationId || getLocationId();
      const body: Record<string, unknown> = {
        key: params.key,
        name: params.name,
      };
      if (params.description) body.description = params.description;

      const data = await apiRequest<unknown>(
        `/locations/${locId}/objects`,
        { method: "POST", body }
      );
      return {
        content: [{ type: "text" as const, text: `Custom object created successfully.\n${formatTextResponse(data)}` }],
      };
    }
  );

  server.registerTool(
    "ghl_update_custom_object",
    {
      title: "Update GoHighLevel Custom Object",
      description: `Update an existing custom object schema.

Args:
  - objectKey (string): Custom object key
  - locationId (string, optional): Location ID (defaults to configured)
  - name (string, optional): Display name
  - description (string, optional): Description

Returns: The updated custom object schema.`,
      inputSchema: {
        objectKey: z.string().min(1).describe("Custom object key"),
        locationId: z.string().optional().describe("Location ID (defaults to configured)"),
        name: z.string().optional().describe("Display name"),
        description: z.string().optional().describe("Description"),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (params) => {
      const locId = params.locationId || getLocationId();
      const body: Record<string, unknown> = {};
      if (params.name !== undefined) body.name = params.name;
      if (params.description !== undefined) body.description = params.description;

      const data = await apiRequest<unknown>(
        `/locations/${locId}/objects/${params.objectKey}`,
        { method: "PUT", body }
      );
      return {
        content: [{ type: "text" as const, text: `Custom object updated successfully.\n${formatTextResponse(data)}` }],
      };
    }
  );

  server.registerTool(
    "ghl_search_custom_object_records",
    {
      title: "Search GoHighLevel Custom Object Records",
      description: `Search records within a custom object.

Args:
  - objectKey (string): Custom object key
  - locationId (string, optional): Location ID (defaults to configured)
  - query (string, optional): Search query
  - page (number, optional): Page number (default: 1)
  - limit (number, optional): Max results (default: 20)
  - filters (object, optional): Additional filter criteria

Returns: List of matching records.`,
      inputSchema: {
        objectKey: z.string().min(1).describe("Custom object key"),
        locationId: z.string().optional().describe("Location ID (defaults to configured)"),
        query: z.string().optional().describe("Search query"),
        page: z.number().int().min(1).default(1).describe("Page number"),
        limit: z.number().int().min(1).max(100).default(DEFAULT_LIMIT).describe("Max results"),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (params) => {
      const locId = params.locationId || getLocationId();
      const body: Record<string, unknown> = {
        page: params.page,
        limit: params.limit,
      };
      if (params.query) body.query = params.query;

      const data = await apiRequest<unknown>(
        `/locations/${locId}/objects/${params.objectKey}/records/search`,
        { method: "POST", body }
      );
      const text = truncateIfNeeded(formatTextResponse(data), CHARACTER_LIMIT);
      return { content: [{ type: "text" as const, text }] };
    }
  );
}
