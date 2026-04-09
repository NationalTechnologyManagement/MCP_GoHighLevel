import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { apiRequest, getLocationId, formatTextResponse, truncateIfNeeded } from "../services/api-client.js";
import { CHARACTER_LIMIT } from "../constants.js";

export function registerDocumentTools(server: McpServer): void {
  server.registerTool(
    "ghl_list_documents",
    {
      title: "List GoHighLevel Documents",
      description: `List all documents in a GoHighLevel location.

Args:
  - locationId (string, optional): Location ID (defaults to configured)

Returns: List of documents with id, name, and other details.`,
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
      const data = await apiRequest<unknown>(
        "/documents/",
        { params: { locationId: locId } }
      );
      const text = truncateIfNeeded(formatTextResponse(data), CHARACTER_LIMIT);
      return { content: [{ type: "text" as const, text }] };
    }
  );

  server.registerTool(
    "ghl_get_document",
    {
      title: "Get GoHighLevel Document",
      description: `Get a single document by ID.

Args:
  - documentId (string): Document ID

Returns: Full document details.`,
      inputSchema: {
        documentId: z.string().min(1).describe("Document ID"),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async ({ documentId }) => {
      const data = await apiRequest<unknown>(`/documents/${documentId}`);
      return {
        content: [{ type: "text" as const, text: formatTextResponse(data) }],
      };
    }
  );

  server.registerTool(
    "ghl_create_document",
    {
      title: "Create GoHighLevel Document",
      description: `Create a new document in GoHighLevel.

Args:
  - name (string): Document name
  - locationId (string, optional): Location ID (defaults to configured)
  - content (string, optional): Document content
  - contactId (string, optional): Associated contact ID

Returns: The created document.`,
      inputSchema: {
        name: z.string().min(1).describe("Document name"),
        locationId: z.string().optional().describe("Location ID (defaults to configured)"),
        content: z.string().optional().describe("Document content"),
        contactId: z.string().optional().describe("Associated contact ID"),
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
        locationId: locId,
        name: params.name,
      };
      if (params.content !== undefined) body.content = params.content;
      if (params.contactId !== undefined) body.contactId = params.contactId;

      const data = await apiRequest<unknown>(
        "/documents/",
        { method: "POST", body }
      );
      return {
        content: [{ type: "text" as const, text: `Document created successfully.\n${formatTextResponse(data)}` }],
      };
    }
  );

  server.registerTool(
    "ghl_delete_document",
    {
      title: "Delete GoHighLevel Document",
      description: `Delete a document from GoHighLevel. This action is irreversible.

Args:
  - documentId (string): Document ID to delete

Returns: Confirmation of deletion.`,
      inputSchema: {
        documentId: z.string().min(1).describe("Document ID to delete"),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async ({ documentId }) => {
      await apiRequest(`/documents/${documentId}`, { method: "DELETE" });
      return {
        content: [{ type: "text" as const, text: `Document ${documentId} deleted successfully.` }],
      };
    }
  );
}
