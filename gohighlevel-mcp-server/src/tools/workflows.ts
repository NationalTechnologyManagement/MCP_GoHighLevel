import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { apiRequest, getLocationId, formatTextResponse, truncateIfNeeded } from "../services/api-client.js";
import { CHARACTER_LIMIT } from "../constants.js";

export function registerWorkflowTools(server: McpServer): void {
  server.registerTool(
    "ghl_list_workflows",
    {
      title: "List GoHighLevel Workflows",
      description: `List all workflows in a GoHighLevel location.

Args:
  - locationId (string, optional): Location ID (defaults to configured)

Returns: List of workflows with id, name, status, and other details.`,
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
      const data = await apiRequest<{ workflows: unknown[] }>(
        "/workflows/",
        { params: { locationId: locId } }
      );
      const text = truncateIfNeeded(formatTextResponse(data), CHARACTER_LIMIT);
      return { content: [{ type: "text" as const, text }] };
    }
  );

  server.registerTool(
    "ghl_get_workflow",
    {
      title: "Get GoHighLevel Workflow",
      description: `Get a single workflow by ID.

Args:
  - workflowId (string): The workflow's unique ID

Returns: Workflow details including name, status, and triggers.`,
      inputSchema: {
        workflowId: z.string().min(1).describe("Workflow ID"),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async ({ workflowId }) => {
      const data = await apiRequest<unknown>(`/workflows/${workflowId}`);
      return {
        content: [{ type: "text" as const, text: formatTextResponse(data) }],
      };
    }
  );
}
