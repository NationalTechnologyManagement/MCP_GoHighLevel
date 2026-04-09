import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { apiRequest, getLocationId, formatTextResponse, truncateIfNeeded } from "../services/api-client.js";
import { CHARACTER_LIMIT, DEFAULT_LIMIT } from "../constants.js";
import type { GHLOpportunity, GHLPipeline } from "../types.js";

export function registerOpportunityTools(server: McpServer): void {
  // List Pipelines
  server.registerTool(
    "ghl_list_pipelines",
    {
      title: "List GoHighLevel Pipelines",
      description: `List all sales pipelines in a GoHighLevel location.

Args:
  - locationId (string, optional): Location ID (defaults to configured)

Returns: List of pipelines with their stages.`,
      inputSchema: {
        locationId: z.string().optional().describe("Location ID"),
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
      const data = await apiRequest<{ pipelines: GHLPipeline[] }>(
        "/opportunities/pipelines",
        { params: { locationId: locId } }
      );

      const result = (data.pipelines || []).map((p) => ({
        id: p.id,
        name: p.name,
        stages: p.stages?.map((s) => ({
          id: s.id,
          name: s.name,
          position: s.position,
        })),
      }));

      return {
        content: [{ type: "text" as const, text: formatTextResponse(result) }],
      };
    }
  );

  // Search Opportunities
  server.registerTool(
    "ghl_search_opportunities",
    {
      title: "Search GoHighLevel Opportunities",
      description: `Search for opportunities (deals) in GoHighLevel.

Args:
  - locationId (string, optional): Location ID
  - pipelineId (string, optional): Filter by pipeline ID
  - pipelineStageId (string, optional): Filter by stage ID
  - contactId (string, optional): Filter by contact ID
  - status (string, optional): Filter by status ("open", "won", "lost", "abandoned")
  - assignedTo (string, optional): Filter by assigned user ID
  - query (string, optional): Search query
  - limit (number, optional): Max results (default: 20)
  - page (number, optional): Page number

Returns: List of opportunities with value, stage, status, and contact info.`,
      inputSchema: {
        locationId: z.string().optional().describe("Location ID"),
        pipelineId: z.string().optional().describe("Filter by pipeline"),
        pipelineStageId: z.string().optional().describe("Filter by stage"),
        contactId: z.string().optional().describe("Filter by contact"),
        status: z.enum(["open", "won", "lost", "abandoned"]).optional().describe("Filter by status"),
        assignedTo: z.string().optional().describe("Filter by assigned user"),
        query: z.string().optional().describe("Search query"),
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
      const queryParams: Record<string, string | number | boolean | undefined> = {
        location_id: locId,
        limit: params.limit,
        page: params.page,
      };

      if (params.pipelineId) queryParams.pipeline_id = params.pipelineId;
      if (params.pipelineStageId) queryParams.pipeline_stage_id = params.pipelineStageId;
      if (params.contactId) queryParams.contact_id = params.contactId;
      if (params.status) queryParams.status = params.status;
      if (params.assignedTo) queryParams.assigned_to = params.assignedTo;
      if (params.query) queryParams.q = params.query;

      const data = await apiRequest<{ opportunities: GHLOpportunity[]; meta: { total: number } }>(
        "/opportunities/search",
        { params: queryParams }
      );

      const result = {
        total: data.meta?.total || 0,
        count: data.opportunities?.length || 0,
        page: params.page,
        opportunities: (data.opportunities || []).map((o) => ({
          id: o.id,
          name: o.name,
          status: o.status,
          pipelineId: o.pipelineId,
          pipelineStageId: o.pipelineStageId,
          contactId: o.contactId,
          monetaryValue: o.monetaryValue,
          assignedTo: o.assignedTo,
          source: o.source,
          dateAdded: o.dateAdded,
        })),
      };

      const text = truncateIfNeeded(formatTextResponse(result), CHARACTER_LIMIT);
      return { content: [{ type: "text" as const, text }] };
    }
  );

  // Get Opportunity
  server.registerTool(
    "ghl_get_opportunity",
    {
      title: "Get GoHighLevel Opportunity",
      description: `Get a single opportunity by ID.

Args:
  - opportunityId (string): Opportunity ID

Returns: Full opportunity details.`,
      inputSchema: {
        opportunityId: z.string().min(1).describe("Opportunity ID"),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async ({ opportunityId }) => {
      const data = await apiRequest<{ opportunity: GHLOpportunity }>(
        `/opportunities/${opportunityId}`
      );
      return {
        content: [{ type: "text" as const, text: formatTextResponse(data.opportunity) }],
      };
    }
  );

  // Create Opportunity
  server.registerTool(
    "ghl_create_opportunity",
    {
      title: "Create GoHighLevel Opportunity",
      description: `Create a new opportunity (deal) in GoHighLevel.

Args:
  - pipelineId (string): Pipeline ID
  - pipelineStageId (string): Stage ID within the pipeline
  - contactId (string): Contact ID
  - name (string): Opportunity name
  - status (string, optional): Status - "open", "won", "lost", "abandoned" (default: "open")
  - monetaryValue (number, optional): Deal value
  - assignedTo (string, optional): User ID to assign
  - source (string, optional): Lead source
  - locationId (string, optional): Location ID

Returns: The created opportunity.`,
      inputSchema: {
        pipelineId: z.string().min(1).describe("Pipeline ID"),
        pipelineStageId: z.string().min(1).describe("Stage ID"),
        contactId: z.string().min(1).describe("Contact ID"),
        name: z.string().min(1).describe("Opportunity name"),
        status: z.enum(["open", "won", "lost", "abandoned"]).default("open").describe("Status"),
        monetaryValue: z.number().optional().describe("Monetary value"),
        assignedTo: z.string().optional().describe("Assigned user ID"),
        source: z.string().optional().describe("Lead source"),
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
      const body: Record<string, unknown> = {
        locationId: locId,
        pipelineId: params.pipelineId,
        pipelineStageId: params.pipelineStageId,
        contactId: params.contactId,
        name: params.name,
        status: params.status,
      };

      if (params.monetaryValue !== undefined) body.monetaryValue = params.monetaryValue;
      if (params.assignedTo) body.assignedTo = params.assignedTo;
      if (params.source) body.source = params.source;

      const data = await apiRequest<{ opportunity: GHLOpportunity }>(
        "/opportunities/",
        { method: "POST", body }
      );

      return {
        content: [
          {
            type: "text" as const,
            text: `Opportunity created successfully.\n${formatTextResponse(data.opportunity)}`,
          },
        ],
      };
    }
  );

  // Update Opportunity
  server.registerTool(
    "ghl_update_opportunity",
    {
      title: "Update GoHighLevel Opportunity",
      description: `Update an existing opportunity. Use this to move deals between stages, change status, or update values.

Args:
  - opportunityId (string): Opportunity ID
  - name, status, pipelineStageId, monetaryValue, assignedTo, source (all optional)

Returns: The updated opportunity.`,
      inputSchema: {
        opportunityId: z.string().min(1).describe("Opportunity ID"),
        name: z.string().optional().describe("New name"),
        status: z.enum(["open", "won", "lost", "abandoned"]).optional().describe("New status"),
        pipelineStageId: z.string().optional().describe("New stage ID"),
        monetaryValue: z.number().optional().describe("New monetary value"),
        assignedTo: z.string().optional().describe("New assigned user"),
        source: z.string().optional().describe("New source"),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (params) => {
      const { opportunityId, ...updateFields } = params;
      const body: Record<string, unknown> = {};

      for (const [key, value] of Object.entries(updateFields)) {
        if (value !== undefined) body[key] = value;
      }

      const data = await apiRequest<{ opportunity: GHLOpportunity }>(
        `/opportunities/${opportunityId}`,
        { method: "PUT", body }
      );

      return {
        content: [
          {
            type: "text" as const,
            text: `Opportunity updated successfully.\n${formatTextResponse(data.opportunity)}`,
          },
        ],
      };
    }
  );

  // Delete Opportunity
  server.registerTool(
    "ghl_delete_opportunity",
    {
      title: "Delete GoHighLevel Opportunity",
      description: `Delete an opportunity. This is irreversible.

Args:
  - opportunityId (string): Opportunity ID to delete

Returns: Confirmation.`,
      inputSchema: {
        opportunityId: z.string().min(1).describe("Opportunity ID"),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async ({ opportunityId }) => {
      await apiRequest(`/opportunities/${opportunityId}`, { method: "DELETE" });
      return {
        content: [
          { type: "text" as const, text: `Opportunity ${opportunityId} deleted successfully.` },
        ],
      };
    }
  );
}
