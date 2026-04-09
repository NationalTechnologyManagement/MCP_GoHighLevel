import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { apiRequest, getLocationId, formatTextResponse, truncateIfNeeded } from "../services/api-client.js";
import { CHARACTER_LIMIT } from "../constants.js";

export function registerTagTools(server: McpServer): void {
  server.registerTool(
    "ghl_list_tags",
    {
      title: "List GoHighLevel Tags",
      description: `List all tags for a location.

Args:
  - locationId (string, optional): Location ID (defaults to configured)

Returns: List of tags with id and name.`,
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
      const data = await apiRequest<{ tags: unknown[] }>(
        `/locations/${locId}/tags`
      );
      const text = truncateIfNeeded(formatTextResponse(data), CHARACTER_LIMIT);
      return { content: [{ type: "text" as const, text }] };
    }
  );

  server.registerTool(
    "ghl_create_tag",
    {
      title: "Create GoHighLevel Tag",
      description: `Create a new tag for a location.

Args:
  - name (string): Tag name
  - locationId (string, optional): Location ID (defaults to configured)

Returns: The created tag.`,
      inputSchema: {
        name: z.string().min(1).describe("Tag name"),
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
      const data = await apiRequest<{ tag: unknown }>(
        `/locations/${locId}/tags`,
        { method: "POST", body: { name: params.name } }
      );
      return {
        content: [{ type: "text" as const, text: `Tag created successfully.\n${formatTextResponse(data.tag)}` }],
      };
    }
  );

  server.registerTool(
    "ghl_delete_tag",
    {
      title: "Delete GoHighLevel Tag",
      description: `Delete a tag from a location. This action is irreversible.

Args:
  - tagId (string): Tag ID to delete
  - locationId (string, optional): Location ID (defaults to configured)

Returns: Confirmation of deletion.`,
      inputSchema: {
        tagId: z.string().min(1).describe("Tag ID to delete"),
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
      await apiRequest(`/locations/${locId}/tags/${params.tagId}`, { method: "DELETE" });
      return {
        content: [{ type: "text" as const, text: `Tag ${params.tagId} deleted successfully.` }],
      };
    }
  );
}
