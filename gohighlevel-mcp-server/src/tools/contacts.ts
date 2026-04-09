import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { apiRequest, getLocationId, formatTextResponse, truncateIfNeeded } from "../services/api-client.js";
import { CHARACTER_LIMIT, DEFAULT_LIMIT } from "../constants.js";
import type { GHLContact } from "../types.js";

export function registerContactTools(server: McpServer): void {
  // Search Contacts
  server.registerTool(
    "ghl_search_contacts",
    {
      title: "Search GoHighLevel Contacts",
      description: `Search for contacts in GoHighLevel by query, email, phone, tags, or other filters.

Args:
  - query (string, optional): Search string to match against contact name, email, or phone
  - email (string, optional): Filter by exact email
  - phone (string, optional): Filter by exact phone number
  - tags (string[], optional): Filter by tags (contacts must have ALL specified tags)
  - locationId (string, optional): Location/sub-account ID (defaults to configured location)
  - limit (number, optional): Max results 1-100 (default: 20)
  - page (number, optional): Page number for pagination (default: 1)

Returns: List of matching contacts with id, name, email, phone, tags, and other details.`,
      inputSchema: {
        query: z.string().optional().describe("Search query for name/email/phone"),
        email: z.string().email().optional().describe("Filter by exact email address"),
        phone: z.string().optional().describe("Filter by phone number"),
        tags: z.array(z.string()).optional().describe("Filter by tags (must have ALL)"),
        locationId: z.string().optional().describe("Location ID (defaults to configured)"),
        limit: z.number().int().min(1).max(100).default(DEFAULT_LIMIT).describe("Max results"),
        page: z.number().int().min(1).default(1).describe("Page number"),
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
        locationId: locId,
        page: params.page,
        pageLimit: params.limit,
      };

      if (params.query) body.query = params.query;
      if (params.email) body.email = params.email;
      if (params.phone) body.phone = params.phone;
      if (params.tags && params.tags.length > 0) body.tags = params.tags;

      const data = await apiRequest<{ contacts: GHLContact[]; total: number }>(
        "/contacts/search",
        { method: "POST", body }
      );

      const result = {
        total: data.total || 0,
        count: data.contacts?.length || 0,
        page: params.page,
        contacts: (data.contacts || []).map(formatContact),
      };

      const text = truncateIfNeeded(formatTextResponse(result), CHARACTER_LIMIT);
      return { content: [{ type: "text" as const, text }] };
    }
  );

  // Get Contact by ID
  server.registerTool(
    "ghl_get_contact",
    {
      title: "Get GoHighLevel Contact",
      description: `Get a single contact by ID from GoHighLevel.

Args:
  - contactId (string): The contact's unique ID

Returns: Full contact details including custom fields, tags, and metadata.`,
      inputSchema: {
        contactId: z.string().min(1).describe("Contact ID"),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async ({ contactId }) => {
      const data = await apiRequest<{ contact: GHLContact }>(
        `/contacts/${contactId}`
      );
      return {
        content: [{ type: "text" as const, text: formatTextResponse(data.contact) }],
      };
    }
  );

  // Create Contact
  server.registerTool(
    "ghl_create_contact",
    {
      title: "Create GoHighLevel Contact",
      description: `Create a new contact in GoHighLevel.

Args:
  - firstName (string, optional): First name
  - lastName (string, optional): Last name
  - email (string, optional): Email address
  - phone (string, optional): Phone number (E.164 format recommended, e.g. +15551234567)
  - companyName (string, optional): Company name
  - tags (string[], optional): Tags to assign
  - source (string, optional): Lead source
  - address1 (string, optional): Street address
  - city (string, optional): City
  - state (string, optional): State
  - postalCode (string, optional): Postal/ZIP code
  - country (string, optional): Country
  - website (string, optional): Website URL
  - timezone (string, optional): Timezone (e.g. "America/New_York")
  - assignedTo (string, optional): User ID to assign contact to
  - locationId (string, optional): Location ID (defaults to configured)

Returns: The created contact with its new ID.`,
      inputSchema: {
        firstName: z.string().optional().describe("First name"),
        lastName: z.string().optional().describe("Last name"),
        email: z.string().email().optional().describe("Email address"),
        phone: z.string().optional().describe("Phone number (E.164 format)"),
        companyName: z.string().optional().describe("Company name"),
        tags: z.array(z.string()).optional().describe("Tags to assign"),
        source: z.string().optional().describe("Lead source"),
        address1: z.string().optional().describe("Street address"),
        city: z.string().optional().describe("City"),
        state: z.string().optional().describe("State"),
        postalCode: z.string().optional().describe("Postal/ZIP code"),
        country: z.string().optional().describe("Country"),
        website: z.string().optional().describe("Website URL"),
        timezone: z.string().optional().describe("Timezone"),
        assignedTo: z.string().optional().describe("Assigned user ID"),
        locationId: z.string().optional().describe("Location ID"),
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
      const body: Record<string, unknown> = { locationId: locId };

      const fields = [
        "firstName", "lastName", "email", "phone", "companyName",
        "tags", "source", "address1", "city", "state", "postalCode",
        "country", "website", "timezone", "assignedTo",
      ] as const;

      for (const field of fields) {
        if (params[field] !== undefined) {
          body[field] = params[field];
        }
      }

      const data = await apiRequest<{ contact: GHLContact }>(
        "/contacts/",
        { method: "POST", body }
      );

      return {
        content: [
          {
            type: "text" as const,
            text: `Contact created successfully.\n${formatTextResponse(data.contact)}`,
          },
        ],
      };
    }
  );

  // Update Contact
  server.registerTool(
    "ghl_update_contact",
    {
      title: "Update GoHighLevel Contact",
      description: `Update an existing contact in GoHighLevel.

Args:
  - contactId (string): Contact ID to update
  - firstName, lastName, email, phone, companyName, tags, source,
    address1, city, state, postalCode, country, website, timezone,
    assignedTo, dnd (all optional): Fields to update

Returns: The updated contact.`,
      inputSchema: {
        contactId: z.string().min(1).describe("Contact ID to update"),
        firstName: z.string().optional().describe("First name"),
        lastName: z.string().optional().describe("Last name"),
        email: z.string().email().optional().describe("Email address"),
        phone: z.string().optional().describe("Phone number"),
        companyName: z.string().optional().describe("Company name"),
        tags: z.array(z.string()).optional().describe("Tags (replaces existing)"),
        source: z.string().optional().describe("Lead source"),
        address1: z.string().optional().describe("Street address"),
        city: z.string().optional().describe("City"),
        state: z.string().optional().describe("State"),
        postalCode: z.string().optional().describe("Postal/ZIP code"),
        country: z.string().optional().describe("Country"),
        website: z.string().optional().describe("Website URL"),
        timezone: z.string().optional().describe("Timezone"),
        assignedTo: z.string().optional().describe("Assigned user ID"),
        dnd: z.boolean().optional().describe("Do Not Disturb flag"),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (params) => {
      const { contactId, ...updateFields } = params;
      const body: Record<string, unknown> = {};

      for (const [key, value] of Object.entries(updateFields)) {
        if (value !== undefined) {
          body[key] = value;
        }
      }

      const data = await apiRequest<{ contact: GHLContact }>(
        `/contacts/${contactId}`,
        { method: "PUT", body }
      );

      return {
        content: [
          {
            type: "text" as const,
            text: `Contact updated successfully.\n${formatTextResponse(data.contact)}`,
          },
        ],
      };
    }
  );

  // Delete Contact
  server.registerTool(
    "ghl_delete_contact",
    {
      title: "Delete GoHighLevel Contact",
      description: `Delete a contact from GoHighLevel. This action is irreversible.

Args:
  - contactId (string): Contact ID to delete

Returns: Confirmation of deletion.`,
      inputSchema: {
        contactId: z.string().min(1).describe("Contact ID to delete"),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async ({ contactId }) => {
      await apiRequest(`/contacts/${contactId}`, { method: "DELETE" });
      return {
        content: [
          { type: "text" as const, text: `Contact ${contactId} deleted successfully.` },
        ],
      };
    }
  );

  // Add Tags to Contact
  server.registerTool(
    "ghl_add_contact_tags",
    {
      title: "Add Tags to GoHighLevel Contact",
      description: `Add one or more tags to a contact.

Args:
  - contactId (string): Contact ID
  - tags (string[]): Tags to add

Returns: Updated tags list.`,
      inputSchema: {
        contactId: z.string().min(1).describe("Contact ID"),
        tags: z.array(z.string()).min(1).describe("Tags to add"),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async ({ contactId, tags }) => {
      const data = await apiRequest<{ tags: string[] }>(
        `/contacts/${contactId}/tags`,
        { method: "POST", body: { tags } }
      );
      return {
        content: [
          { type: "text" as const, text: `Tags added. Current tags: ${JSON.stringify(data.tags)}` },
        ],
      };
    }
  );

  // Remove Tags from Contact
  server.registerTool(
    "ghl_remove_contact_tags",
    {
      title: "Remove Tags from GoHighLevel Contact",
      description: `Remove one or more tags from a contact.

Args:
  - contactId (string): Contact ID
  - tags (string[]): Tags to remove

Returns: Updated tags list.`,
      inputSchema: {
        contactId: z.string().min(1).describe("Contact ID"),
        tags: z.array(z.string()).min(1).describe("Tags to remove"),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async ({ contactId, tags }) => {
      const data = await apiRequest<{ tags: string[] }>(
        `/contacts/${contactId}/tags`,
        { method: "DELETE", body: { tags } }
      );
      return {
        content: [
          { type: "text" as const, text: `Tags removed. Current tags: ${JSON.stringify(data.tags)}` },
        ],
      };
    }
  );
}

function formatContact(c: GHLContact): Record<string, unknown> {
  return {
    id: c.id,
    name: c.name || `${c.firstName || ""} ${c.lastName || ""}`.trim(),
    email: c.email,
    phone: c.phone,
    companyName: c.companyName,
    tags: c.tags,
    source: c.source,
    assignedTo: c.assignedTo,
    dateAdded: c.dateAdded,
    dnd: c.dnd,
  };
}
