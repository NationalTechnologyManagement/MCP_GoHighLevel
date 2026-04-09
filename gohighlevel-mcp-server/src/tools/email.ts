import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { apiRequest, getLocationId, formatTextResponse, truncateIfNeeded } from "../services/api-client.js";
import { CHARACTER_LIMIT, DEFAULT_LIMIT } from "../constants.js";

// ==================== TYPES ====================

interface EmailTemplate {
  id: string;
  locationId?: string;
  name: string;
  subject?: string;
  html?: string;
  previewUrl?: string;
  type?: string;
  templateType?: string;
  dateAdded?: string;
  dateUpdated?: string;
  lastUpdated?: string;
  updatedBy?: string;
  isPlainText?: boolean;
  version?: string;
  [key: string]: unknown;
}

interface EmailCampaign {
  id: string;
  locationId?: string;
  name: string;
  status?: string;
  type?: string;
  emailTemplateId?: string;
  scheduledAt?: string;
  sentAt?: string;
  stats?: Record<string, unknown>;
  dateAdded?: string;
  dateUpdated?: string;
  [key: string]: unknown;
}

// ==================== REGISTRATION ====================

export function registerEmailTools(server: McpServer): void {
  // ==================== EMAIL TEMPLATES ====================

  server.registerTool(
    "ghl_email_list_templates",
    {
      title: "List GoHighLevel Email Templates",
      description: `Fetch email templates for a location. Returns template IDs, names, and metadata.

Args:
  - locationId (string, optional): Location ID (defaults to configured)
  - originId (string, optional): Filter by origin/source ID
  - limit (number, optional): Max results (default: 20)
  - offset (number, optional): Records to skip for pagination (default: 0)
  - search (string, optional): Search templates by name
  - sortByDate (string, optional): Sort by date - "asc" or "desc"

Returns: List of email templates with id, name, subject, and type.`,
      inputSchema: {
        locationId: z.string().optional().describe("Location ID"),
        originId: z.string().optional().describe("Filter by origin ID"),
        limit: z.number().int().min(1).max(100).default(DEFAULT_LIMIT).describe("Max results"),
        offset: z.number().int().min(0).default(0).describe("Records to skip (pagination offset)"),
        search: z.string().optional().describe("Search templates by name"),
        sortByDate: z.enum(["asc", "desc"]).optional().describe("Sort by date"),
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
        locationId: locId,
        limit: params.limit,
        offset: params.offset,
      };

      if (params.originId) queryParams.originId = params.originId;
      if (params.search) queryParams.search = params.search;
      if (params.sortByDate) queryParams.sortByDate = params.sortByDate;

      const data = await apiRequest<Record<string, unknown>>(
        "/emails/builder",
        { params: queryParams }
      );

      // Defensive parsing: API response key for the templates array is undocumented.
      // Try known keys first, then fall back to finding any array in the response.
      let templates: EmailTemplate[] = [];
      if (Array.isArray(data)) {
        templates = data as EmailTemplate[];
      } else if (data) {
        // Try common keys first
        for (const key of ["templates", "data", "rows", "items", "results"]) {
          if (Array.isArray(data[key])) {
            templates = data[key] as EmailTemplate[];
            break;
          }
        }
        // If still empty, find any array value in the response
        if (templates.length === 0) {
          for (const value of Object.values(data)) {
            if (Array.isArray(value) && value.length > 0) {
              templates = value as EmailTemplate[];
              break;
            }
          }
        }
      }

      const result = {
        total: (data.total as number) || templates.length,
        count: templates.length,
        templates: templates.map(formatTemplate),
        // Include raw response keys for debugging if no templates found
        ...(templates.length === 0 && { _debug_response_keys: Object.keys(data) }),
      };

      const text = truncateIfNeeded(formatTextResponse(result), CHARACTER_LIMIT);
      return { content: [{ type: "text" as const, text }] };
    }
  );

  server.registerTool(
    "ghl_email_create_template",
    {
      title: "Create GoHighLevel Email Template",
      description: `Create a new email template in GoHighLevel.

After creating the template, use ghl_email_save_template_data to add HTML content.

Args:
  - name (string): Template name
  - type (string): Template type - one of: "html", "folder", "import", "builder", "blank"
  - locationId (string, optional): Location ID
  - title (string, optional): Template title
  - parentId (string, optional): Parent folder ID
  - builderVersion (string, optional): Builder version

Returns: The new template ID (returned as 'redirect' field).`,
      inputSchema: {
        name: z.string().min(1).describe("Template name"),
        type: z.enum(["html", "folder", "import", "builder", "blank"]).describe("Template type"),
        locationId: z.string().optional().describe("Location ID"),
        title: z.string().optional().describe("Template title"),
        parentId: z.string().optional().describe("Parent folder ID"),
        builderVersion: z.string().optional().describe("Builder version"),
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
        type: params.type,
      };

      if (params.title) body.title = params.title;
      if (params.parentId) body.parentId = params.parentId;
      if (params.builderVersion) body.builderVersion = params.builderVersion;

      const data = await apiRequest<{ redirect?: string; traceId?: string }>(
        "/emails/builder",
        { method: "POST", body }
      );

      const templateId = data.redirect || "unknown";
      return {
        content: [
          {
            type: "text" as const,
            text: `Email template created successfully.\nTemplate ID: ${templateId}\n${formatTextResponse(data)}`,
          },
        ],
      };
    }
  );

  server.registerTool(
    "ghl_email_save_template_data",
    {
      title: "Save GoHighLevel Email Template Data",
      description: `Save HTML content and settings to an email template. Use this after creating a template with ghl_email_create_template, or to update an existing template's content.

Args:
  - templateId (string): Template ID to save data to
  - updatedBy (string): User or system ID performing the update
  - html (string): HTML content of the email template
  - editorType (string): Editor type - "html" or "builder"
  - locationId (string, optional): Location ID
  - previewText (string, optional): Email preview/preheader text
  - isPlainText (boolean, optional): Whether the template is plain text

Returns: Confirmation with preview URL and download URL.`,
      inputSchema: {
        templateId: z.string().min(1).describe("Template ID to save data to"),
        updatedBy: z.string().min(1).describe("User or system ID performing the update"),
        html: z.string().min(1).describe("HTML content of the email template"),
        editorType: z.enum(["html", "builder"]).describe("Editor type"),
        locationId: z.string().optional().describe("Location ID"),
        previewText: z.string().optional().describe("Email preview/preheader text"),
        isPlainText: z.boolean().optional().describe("Whether the template is plain text"),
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
      const body: Record<string, unknown> = {
        locationId: locId,
        templateId: params.templateId,
        updatedBy: params.updatedBy,
        html: params.html,
        editorType: params.editorType,
      };

      if (params.previewText) body.previewText = params.previewText;
      if (params.isPlainText !== undefined) body.isPlainText = params.isPlainText;

      const data = await apiRequest<{ ok?: boolean; traceId?: string; previewUrl?: string; templateDownloadUrl?: string }>(
        "/emails/builder/data",
        { method: "POST", body }
      );

      return {
        content: [
          {
            type: "text" as const,
            text: `Email template data saved successfully.\n${formatTextResponse(data)}`,
          },
        ],
      };
    }
  );

  server.registerTool(
    "ghl_email_delete_template",
    {
      title: "Delete GoHighLevel Email Template",
      description: `Delete an email template. Irreversible.

Args:
  - templateId (string): Template ID to delete
  - locationId (string, optional): Location ID

Returns: Confirmation.`,
      inputSchema: {
        templateId: z.string().min(1).describe("Template ID to delete"),
        locationId: z.string().optional().describe("Location ID"),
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
      await apiRequest(
        `/emails/builder/${locId}/${params.templateId}`,
        { method: "DELETE" }
      );
      return {
        content: [
          { type: "text" as const, text: `Email template ${params.templateId} deleted successfully.` },
        ],
      };
    }
  );

  // ==================== EMAIL CAMPAIGNS ====================

  server.registerTool(
    "ghl_email_list_campaigns",
    {
      title: "List GoHighLevel Email Campaigns",
      description: `List email campaigns for a location. Returns campaign metadata, status, and stats.

Args:
  - locationId (string, optional): Location ID (defaults to configured)
  - status (string, optional): Filter by status
  - limit (number, optional): Max results (default: 20)
  - skip (number, optional): Records to skip (default: 0)

Returns: List of email campaigns with name, status, stats, and schedule info.`,
      inputSchema: {
        locationId: z.string().optional().describe("Location ID"),
        status: z.string().optional().describe("Filter by campaign status"),
        limit: z.number().int().min(1).max(100).default(DEFAULT_LIMIT).describe("Max results"),
        skip: z.number().int().min(0).default(0).describe("Records to skip"),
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
        locationId: locId,
        limit: params.limit,
        skip: params.skip,
      };

      if (params.status) queryParams.status = params.status;

      const data = await apiRequest<{ campaigns: EmailCampaign[]; total?: number }>(
        "/emails/campaigns",
        { params: queryParams }
      );

      const result = {
        total: data.total || 0,
        count: data.campaigns?.length || 0,
        campaigns: (data.campaigns || []).map(formatCampaign),
      };

      const text = truncateIfNeeded(formatTextResponse(result), CHARACTER_LIMIT);
      return { content: [{ type: "text" as const, text }] };
    }
  );

  // ==================== LOCATION EMAIL/SMS TEMPLATES ====================

  server.registerTool(
    "ghl_list_location_templates",
    {
      title: "List Location Email/SMS Templates",
      description: `List all email and SMS templates at the sub-account/location level.
This is different from the email builder templates - these are the templates
accessible in workflows and manual sends.

Args:
  - locationId (string, optional): Location ID
  - type (string, optional): Filter by type - "email", "sms", or omit for all

Returns: List of templates with name, type, and content.`,
      inputSchema: {
        locationId: z.string().optional().describe("Location ID"),
        type: z.enum(["email", "sms"]).optional().describe("Filter by template type"),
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
      const queryParams: Record<string, string | number | boolean | undefined> = {};

      if (params.type) queryParams.type = params.type;

      const data = await apiRequest<{ templates: Array<Record<string, unknown>> }>(
        `/locations/${locId}/templates`,
        { params: queryParams }
      );

      const text = truncateIfNeeded(formatTextResponse(data.templates || data), CHARACTER_LIMIT);
      return { content: [{ type: "text" as const, text }] };
    }
  );
}

// ==================== FORMAT HELPERS ====================

function formatTemplate(t: EmailTemplate): Record<string, unknown> {
  return {
    id: t.id,
    name: t.name,
    subject: t.subject,
    // API may return "templateType" or "type"
    type: t.templateType || t.type,
    previewUrl: t.previewUrl,
    dateAdded: t.dateAdded,
    // API may return "lastUpdated" or "dateUpdated"
    dateUpdated: t.lastUpdated || t.dateUpdated,
    isPlainText: t.isPlainText,
    version: t.version,
  };
}

function formatCampaign(c: EmailCampaign): Record<string, unknown> {
  return {
    id: c.id,
    name: c.name,
    status: c.status,
    type: c.type,
    emailTemplateId: c.emailTemplateId,
    scheduledAt: c.scheduledAt,
    sentAt: c.sentAt,
    stats: c.stats,
    dateAdded: c.dateAdded,
  };
}
