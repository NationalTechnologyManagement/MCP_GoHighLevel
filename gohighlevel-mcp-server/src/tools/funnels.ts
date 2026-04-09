import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { apiRequest, getLocationId, formatTextResponse, truncateIfNeeded } from "../services/api-client.js";
import { CHARACTER_LIMIT, DEFAULT_LIMIT } from "../constants.js";

export function registerFunnelTools(server: McpServer): void {
  server.registerTool(
    "ghl_list_funnels",
    {
      title: "List GoHighLevel Funnels",
      description: `List all funnels in a GoHighLevel location.

Args:
  - locationId (string, optional): Location ID (defaults to configured)
  - limit (number, optional): Max results (default: 20)
  - offset (number, optional): Pagination offset (default: 0)

Returns: List of funnels with id, name, and other details.`,
      inputSchema: {
        locationId: z.string().optional().describe("Location ID (defaults to configured)"),
        limit: z.number().int().min(1).max(100).default(DEFAULT_LIMIT).describe("Max results"),
        offset: z.number().int().min(0).default(0).describe("Pagination offset"),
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
      const data = await apiRequest<Record<string, unknown>>(
        "/funnels/funnel/list",
        {
          params: {
            locationId: locId,
            limit: params.limit,
            offset: params.offset,
          },
        }
      );
      const text = truncateIfNeeded(formatTextResponse(data), CHARACTER_LIMIT);
      return { content: [{ type: "text" as const, text }] };
    }
  );

  server.registerTool(
    "ghl_get_funnel",
    {
      title: "Get GoHighLevel Funnel",
      description: `Get a single funnel by ID, including its pages.

Args:
  - funnelId (string): The funnel's unique ID

Returns: Funnel details including name, steps, and pages.`,
      inputSchema: {
        funnelId: z.string().min(1).describe("Funnel ID"),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async ({ funnelId }) => {
      const data = await apiRequest<unknown>(`/funnels/${funnelId}`);
      return {
        content: [{ type: "text" as const, text: formatTextResponse(data) }],
      };
    }
  );

  server.registerTool(
    "ghl_list_funnel_pages",
    {
      title: "List GoHighLevel Funnel Pages",
      description: `List all pages for a specific funnel.

Args:
  - funnelId (string): Funnel ID
  - locationId (string, optional): Location ID (defaults to configured)
  - limit (number, optional): Max results (default: 20)
  - offset (number, optional): Pagination offset (default: 0)

Returns: List of funnel pages with id, name, and other details.`,
      inputSchema: {
        funnelId: z.string().min(1).describe("Funnel ID"),
        locationId: z.string().optional().describe("Location ID (defaults to configured)"),
        limit: z.number().int().min(1).max(100).default(DEFAULT_LIMIT).describe("Max results"),
        offset: z.number().int().min(0).default(0).describe("Pagination offset"),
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
      const data = await apiRequest<Record<string, unknown>>(
        "/funnels/page",
        {
          params: {
            locationId: locId,
            funnelId: params.funnelId,
            limit: params.limit,
            offset: params.offset,
          },
        }
      );
      const text = truncateIfNeeded(formatTextResponse(data), CHARACTER_LIMIT);
      return { content: [{ type: "text" as const, text }] };
    }
  );
}
