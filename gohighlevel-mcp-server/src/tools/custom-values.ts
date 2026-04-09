import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { apiRequest, getLocationId, formatTextResponse, truncateIfNeeded } from "../services/api-client.js";
import { CHARACTER_LIMIT } from "../constants.js";

export function registerCustomValueTools(server: McpServer): void {
  server.registerTool(
    "ghl_list_custom_values",
    {
      title: "List GoHighLevel Custom Values",
      description: `List all custom values for a location.

Args:
  - locationId (string, optional): Location ID (defaults to configured)

Returns: List of custom values with id, name, and value.`,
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
      const data = await apiRequest<{ customValues: unknown[] }>(
        `/locations/${locId}/customValues`
      );
      const text = truncateIfNeeded(formatTextResponse(data), CHARACTER_LIMIT);
      return { content: [{ type: "text" as const, text }] };
    }
  );

  server.registerTool(
    "ghl_get_custom_value",
    {
      title: "Get GoHighLevel Custom Value",
      description: `Get a single custom value by ID.

Args:
  - id (string): Custom value ID
  - locationId (string, optional): Location ID (defaults to configured)

Returns: Custom value details.`,
      inputSchema: {
        id: z.string().min(1).describe("Custom value ID"),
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
      const data = await apiRequest<unknown>(`/locations/${locId}/customValues/${params.id}`);
      return {
        content: [{ type: "text" as const, text: formatTextResponse(data) }],
      };
    }
  );

  server.registerTool(
    "ghl_create_custom_value",
    {
      title: "Create GoHighLevel Custom Value",
      description: `Create a new custom value for a location.

Args:
  - name (string): Custom value name
  - value (string): Custom value content
  - locationId (string, optional): Location ID (defaults to configured)

Returns: The created custom value.`,
      inputSchema: {
        name: z.string().min(1).describe("Custom value name"),
        value: z.string().min(1).describe("Custom value content"),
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
      const data = await apiRequest<{ customValue: unknown }>(
        `/locations/${locId}/customValues`,
        { method: "POST", body: { name: params.name, value: params.value } }
      );
      return {
        content: [{ type: "text" as const, text: `Custom value created successfully.\n${formatTextResponse(data.customValue)}` }],
      };
    }
  );

  server.registerTool(
    "ghl_update_custom_value",
    {
      title: "Update GoHighLevel Custom Value",
      description: `Update an existing custom value.

Args:
  - id (string): Custom value ID
  - locationId (string, optional): Location ID (defaults to configured)
  - name (string, optional): Custom value name
  - value (string, optional): Custom value content

Returns: The updated custom value.`,
      inputSchema: {
        id: z.string().min(1).describe("Custom value ID"),
        locationId: z.string().optional().describe("Location ID (defaults to configured)"),
        name: z.string().optional().describe("Custom value name"),
        value: z.string().optional().describe("Custom value content"),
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
      if (params.value !== undefined) body.value = params.value;
      const data = await apiRequest<{ customValue: unknown }>(
        `/locations/${locId}/customValues/${params.id}`,
        { method: "PUT", body }
      );
      return {
        content: [{ type: "text" as const, text: `Custom value updated successfully.\n${formatTextResponse(data.customValue)}` }],
      };
    }
  );

  server.registerTool(
    "ghl_delete_custom_value",
    {
      title: "Delete GoHighLevel Custom Value",
      description: `Delete a custom value. This action is irreversible.

Args:
  - id (string): Custom value ID
  - locationId (string, optional): Location ID (defaults to configured)

Returns: Confirmation of deletion.`,
      inputSchema: {
        id: z.string().min(1).describe("Custom value ID"),
        locationId: z.string().optional().describe("Location ID (defaults to configured)"),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (params) => {
      const locId = params.locationId || getLocationId();
      await apiRequest(`/locations/${locId}/customValues/${params.id}`, { method: "DELETE" });
      return {
        content: [{ type: "text" as const, text: `Custom value ${params.id} deleted successfully.` }],
      };
    }
  );
}
