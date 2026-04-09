import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { apiRequest, getLocationId, formatTextResponse, truncateIfNeeded } from "../services/api-client.js";
import { CHARACTER_LIMIT, DEFAULT_LIMIT } from "../constants.js";

export function registerFormSurveyTools(server: McpServer): void {
  server.registerTool(
    "ghl_list_forms",
    {
      title: "List GoHighLevel Forms",
      description: `List all forms in a GoHighLevel location.

Args:
  - locationId (string, optional): Location ID (defaults to configured)

Returns: List of forms with id, name, and other details.`,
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
      const data = await apiRequest<{ forms: unknown[] }>(
        "/forms/",
        { params: { locationId: locId } }
      );
      const text = truncateIfNeeded(formatTextResponse(data), CHARACTER_LIMIT);
      return { content: [{ type: "text" as const, text }] };
    }
  );

  server.registerTool(
    "ghl_get_form_submissions",
    {
      title: "Get GoHighLevel Form Submissions",
      description: `Get submissions for a specific form.

Args:
  - formId (string): Form ID
  - locationId (string, optional): Location ID (defaults to configured)
  - page (number, optional): Page number (default: 1)
  - limit (number, optional): Max results per page (default: 20)
  - startAt (string, optional): Filter submissions from this date (ISO 8601)
  - endAt (string, optional): Filter submissions until this date (ISO 8601)

Returns: List of form submissions.`,
      inputSchema: {
        formId: z.string().min(1).describe("Form ID"),
        locationId: z.string().optional().describe("Location ID (defaults to configured)"),
        page: z.number().int().min(1).default(1).describe("Page number"),
        limit: z.number().int().min(1).max(100).default(DEFAULT_LIMIT).describe("Max results"),
        startAt: z.string().optional().describe("Start date filter (ISO 8601)"),
        endAt: z.string().optional().describe("End date filter (ISO 8601)"),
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
        "/forms/submissions",
        {
          params: {
            locationId: locId,
            formId: params.formId,
            page: params.page,
            limit: params.limit,
            startAt: params.startAt,
            endAt: params.endAt,
          },
        }
      );
      const text = truncateIfNeeded(formatTextResponse(data), CHARACTER_LIMIT);
      return { content: [{ type: "text" as const, text }] };
    }
  );

  server.registerTool(
    "ghl_list_surveys",
    {
      title: "List GoHighLevel Surveys",
      description: `List all surveys in a GoHighLevel location.

Args:
  - locationId (string, optional): Location ID (defaults to configured)

Returns: List of surveys with id, name, and other details.`,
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
      const data = await apiRequest<{ surveys: unknown[] }>(
        "/surveys/",
        { params: { locationId: locId } }
      );
      const text = truncateIfNeeded(formatTextResponse(data), CHARACTER_LIMIT);
      return { content: [{ type: "text" as const, text }] };
    }
  );

  server.registerTool(
    "ghl_get_survey_submissions",
    {
      title: "Get GoHighLevel Survey Submissions",
      description: `Get submissions for a specific survey.

Args:
  - surveyId (string): Survey ID
  - locationId (string, optional): Location ID (defaults to configured)
  - page (number, optional): Page number (default: 1)
  - limit (number, optional): Max results per page (default: 20)
  - startAt (string, optional): Filter submissions from this date (ISO 8601)
  - endAt (string, optional): Filter submissions until this date (ISO 8601)

Returns: List of survey submissions.`,
      inputSchema: {
        surveyId: z.string().min(1).describe("Survey ID"),
        locationId: z.string().optional().describe("Location ID (defaults to configured)"),
        page: z.number().int().min(1).default(1).describe("Page number"),
        limit: z.number().int().min(1).max(100).default(DEFAULT_LIMIT).describe("Max results"),
        startAt: z.string().optional().describe("Start date filter (ISO 8601)"),
        endAt: z.string().optional().describe("End date filter (ISO 8601)"),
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
        "/surveys/submissions",
        {
          params: {
            locationId: locId,
            surveyId: params.surveyId,
            page: params.page,
            limit: params.limit,
            startAt: params.startAt,
            endAt: params.endAt,
          },
        }
      );
      const text = truncateIfNeeded(formatTextResponse(data), CHARACTER_LIMIT);
      return { content: [{ type: "text" as const, text }] };
    }
  );
}
