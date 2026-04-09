import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { apiRequest, getLocationId, formatTextResponse, truncateIfNeeded } from "../services/api-client.js";
import { CHARACTER_LIMIT } from "../constants.js";

export function registerBusinessTools(server: McpServer): void {
  server.registerTool(
    "ghl_list_businesses",
    {
      title: "List GoHighLevel Businesses",
      description: `List all businesses in a GoHighLevel location.

Args:
  - locationId (string, optional): Location ID (defaults to configured)

Returns: List of businesses with id, name, and other details.`,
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
      const data = await apiRequest<{ businesses: unknown[] }>(
        "/businesses/",
        { params: { locationId: locId } }
      );
      const text = truncateIfNeeded(formatTextResponse(data), CHARACTER_LIMIT);
      return { content: [{ type: "text" as const, text }] };
    }
  );

  server.registerTool(
    "ghl_get_business",
    {
      title: "Get GoHighLevel Business",
      description: `Get a single business by ID.

Args:
  - businessId (string): The business's unique ID

Returns: Full business details.`,
      inputSchema: {
        businessId: z.string().min(1).describe("Business ID"),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async ({ businessId }) => {
      const data = await apiRequest<{ business: unknown }>(`/businesses/${businessId}`);
      return {
        content: [{ type: "text" as const, text: formatTextResponse(data.business) }],
      };
    }
  );

  server.registerTool(
    "ghl_create_business",
    {
      title: "Create GoHighLevel Business",
      description: `Create a new business in GoHighLevel.

Args:
  - name (string): Business name
  - locationId (string, optional): Location ID (defaults to configured)
  - phone (string, optional): Phone number
  - email (string, optional): Email address
  - website (string, optional): Website URL
  - address (string, optional): Street address
  - city (string, optional): City
  - state (string, optional): State
  - postalCode (string, optional): Postal/ZIP code
  - country (string, optional): Country
  - description (string, optional): Business description

Returns: The created business.`,
      inputSchema: {
        name: z.string().min(1).describe("Business name"),
        locationId: z.string().optional().describe("Location ID (defaults to configured)"),
        phone: z.string().optional().describe("Phone number"),
        email: z.string().email().optional().describe("Email address"),
        website: z.string().optional().describe("Website URL"),
        address: z.string().optional().describe("Street address"),
        city: z.string().optional().describe("City"),
        state: z.string().optional().describe("State"),
        postalCode: z.string().optional().describe("Postal/ZIP code"),
        country: z.string().optional().describe("Country"),
        description: z.string().optional().describe("Business description"),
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
      const { locationId: _loc, ...fields } = params;
      const body: Record<string, unknown> = { locationId: locId };
      for (const [key, value] of Object.entries(fields)) {
        if (value !== undefined) body[key] = value;
      }
      const data = await apiRequest<{ business: unknown }>(
        "/businesses/",
        { method: "POST", body }
      );
      return {
        content: [{ type: "text" as const, text: `Business created successfully.\n${formatTextResponse(data.business)}` }],
      };
    }
  );

  server.registerTool(
    "ghl_update_business",
    {
      title: "Update GoHighLevel Business",
      description: `Update an existing business in GoHighLevel.

Args:
  - businessId (string): Business ID to update
  - name, phone, email, website, address, city, state, postalCode, country, description (all optional): Fields to update

Returns: The updated business.`,
      inputSchema: {
        businessId: z.string().min(1).describe("Business ID to update"),
        name: z.string().optional().describe("Business name"),
        phone: z.string().optional().describe("Phone number"),
        email: z.string().email().optional().describe("Email address"),
        website: z.string().optional().describe("Website URL"),
        address: z.string().optional().describe("Street address"),
        city: z.string().optional().describe("City"),
        state: z.string().optional().describe("State"),
        postalCode: z.string().optional().describe("Postal/ZIP code"),
        country: z.string().optional().describe("Country"),
        description: z.string().optional().describe("Business description"),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (params) => {
      const { businessId, ...updateFields } = params;
      const body: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(updateFields)) {
        if (value !== undefined) body[key] = value;
      }
      const data = await apiRequest<{ business: unknown }>(
        `/businesses/${businessId}`,
        { method: "PUT", body }
      );
      return {
        content: [{ type: "text" as const, text: `Business updated successfully.\n${formatTextResponse(data.business)}` }],
      };
    }
  );

  server.registerTool(
    "ghl_delete_business",
    {
      title: "Delete GoHighLevel Business",
      description: `Delete a business from GoHighLevel. This action is irreversible.

Args:
  - businessId (string): Business ID to delete

Returns: Confirmation of deletion.`,
      inputSchema: {
        businessId: z.string().min(1).describe("Business ID to delete"),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async ({ businessId }) => {
      await apiRequest(`/businesses/${businessId}`, { method: "DELETE" });
      return {
        content: [{ type: "text" as const, text: `Business ${businessId} deleted successfully.` }],
      };
    }
  );
}
