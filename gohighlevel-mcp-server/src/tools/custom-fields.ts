import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { apiRequest, getLocationId, formatTextResponse, truncateIfNeeded } from "../services/api-client.js";
import { CHARACTER_LIMIT } from "../constants.js";

export function registerCustomFieldTools(server: McpServer): void {
  server.registerTool(
    "ghl_list_custom_fields",
    {
      title: "List GoHighLevel Custom Fields",
      description: `List all custom fields for a location.

Args:
  - locationId (string, optional): Location ID (defaults to configured)
  - model (string, optional): Filter by model type: "contact", "opportunity", or "all" (default: "all")

Returns: List of custom fields with id, name, dataType, and other details.`,
      inputSchema: {
        locationId: z.string().optional().describe("Location ID (defaults to configured)"),
        model: z.enum(["contact", "opportunity", "all"]).default("all").describe("Model type filter"),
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
      const data = await apiRequest<{ customFields: unknown[] }>(
        `/locations/${locId}/customFields`,
        { params: { model: params.model } }
      );
      const text = truncateIfNeeded(formatTextResponse(data), CHARACTER_LIMIT);
      return { content: [{ type: "text" as const, text }] };
    }
  );

  server.registerTool(
    "ghl_get_custom_field",
    {
      title: "Get GoHighLevel Custom Field",
      description: `Get a single custom field by ID.

Args:
  - id (string): Custom field ID
  - locationId (string, optional): Location ID (defaults to configured)

Returns: Custom field details.`,
      inputSchema: {
        id: z.string().min(1).describe("Custom field ID"),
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
      const data = await apiRequest<unknown>(`/locations/${locId}/customFields/${params.id}`);
      return {
        content: [{ type: "text" as const, text: formatTextResponse(data) }],
      };
    }
  );

  server.registerTool(
    "ghl_create_custom_field",
    {
      title: "Create GoHighLevel Custom Field",
      description: `Create a new custom field for a location.

Args:
  - name (string): Field name
  - dataType (string): Data type (e.g. "TEXT", "NUMBER", "DATE", "CHECKBOX", "DROPDOWN", "RADIO", "TEXTAREA", "MONETARY")
  - locationId (string, optional): Location ID (defaults to configured)
  - model (string, optional): Model type: "contact" or "opportunity" (default: "contact")
  - placeholder (string, optional): Placeholder text
  - acceptableValues (string[], optional): For DROPDOWN/RADIO fields, list of acceptable values
  - position (number, optional): Display position/order

Returns: The created custom field.`,
      inputSchema: {
        name: z.string().min(1).describe("Field name"),
        dataType: z.string().min(1).describe("Data type (TEXT, NUMBER, DATE, CHECKBOX, DROPDOWN, RADIO, TEXTAREA, MONETARY)"),
        locationId: z.string().optional().describe("Location ID (defaults to configured)"),
        model: z.enum(["contact", "opportunity"]).default("contact").describe("Model type"),
        placeholder: z.string().optional().describe("Placeholder text"),
        acceptableValues: z.array(z.string()).optional().describe("Acceptable values for DROPDOWN/RADIO"),
        position: z.number().int().optional().describe("Display position/order"),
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
        name: params.name,
        dataType: params.dataType,
        model: params.model,
      };
      if (params.placeholder) body.placeholder = params.placeholder;
      if (params.acceptableValues) body.acceptableValues = params.acceptableValues;
      if (params.position !== undefined) body.position = params.position;

      const data = await apiRequest<{ customField: unknown }>(
        `/locations/${locId}/customFields`,
        { method: "POST", body }
      );
      return {
        content: [{ type: "text" as const, text: `Custom field created successfully.\n${formatTextResponse(data.customField)}` }],
      };
    }
  );

  server.registerTool(
    "ghl_update_custom_field",
    {
      title: "Update GoHighLevel Custom Field",
      description: `Update an existing custom field.

Args:
  - id (string): Custom field ID
  - locationId (string, optional): Location ID (defaults to configured)
  - name (string, optional): Field name
  - placeholder (string, optional): Placeholder text
  - acceptableValues (string[], optional): Acceptable values for DROPDOWN/RADIO
  - position (number, optional): Display position/order

Returns: The updated custom field.`,
      inputSchema: {
        id: z.string().min(1).describe("Custom field ID"),
        locationId: z.string().optional().describe("Location ID (defaults to configured)"),
        name: z.string().optional().describe("Field name"),
        placeholder: z.string().optional().describe("Placeholder text"),
        acceptableValues: z.array(z.string()).optional().describe("Acceptable values"),
        position: z.number().int().optional().describe("Display position/order"),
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
      const { id, locationId: _loc, ...updateFields } = params;
      const body: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(updateFields)) {
        if (value !== undefined) body[key] = value;
      }
      const data = await apiRequest<{ customField: unknown }>(
        `/locations/${locId}/customFields/${id}`,
        { method: "PUT", body }
      );
      return {
        content: [{ type: "text" as const, text: `Custom field updated successfully.\n${formatTextResponse(data.customField)}` }],
      };
    }
  );

  server.registerTool(
    "ghl_delete_custom_field",
    {
      title: "Delete GoHighLevel Custom Field",
      description: `Delete a custom field. This action is irreversible.

Args:
  - id (string): Custom field ID
  - locationId (string, optional): Location ID (defaults to configured)

Returns: Confirmation of deletion.`,
      inputSchema: {
        id: z.string().min(1).describe("Custom field ID"),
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
      await apiRequest(`/locations/${locId}/customFields/${params.id}`, { method: "DELETE" });
      return {
        content: [{ type: "text" as const, text: `Custom field ${params.id} deleted successfully.` }],
      };
    }
  );
}
