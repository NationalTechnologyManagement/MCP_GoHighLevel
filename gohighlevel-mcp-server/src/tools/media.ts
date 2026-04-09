import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { apiRequest, getLocationId, formatTextResponse, truncateIfNeeded, getToken } from "../services/api-client.js";
import { API_BASE_URL, API_VERSION, CHARACTER_LIMIT, DEFAULT_LIMIT } from "../constants.js";

export function registerMediaTools(server: McpServer): void {
  server.registerTool(
    "ghl_list_media",
    {
      title: "List GoHighLevel Media Files",
      description: `List media files in the GoHighLevel media library.

Args:
  - locationId (string, optional): Location ID (defaults to configured)
  - offset (number, optional): Offset for pagination (default: 0)
  - limit (number, optional): Max results (default: 20)
  - sortBy (string, optional): Sort field (e.g. "createdAt", "name")
  - sortOrder (string, optional): Sort order: "asc" or "desc"

Returns: List of media files with id, name, url, and other details.`,
      inputSchema: {
        locationId: z.string().optional().describe("Location ID (defaults to configured)"),
        offset: z.number().int().min(0).default(0).describe("Pagination offset"),
        limit: z.number().int().min(1).max(100).default(DEFAULT_LIMIT).describe("Max results"),
        sortBy: z.string().optional().describe("Sort field (e.g. createdAt, name)"),
        sortOrder: z.enum(["asc", "desc"]).optional().describe("Sort order"),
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
        "/medias/files",
        {
          params: {
            locationId: locId,
            offset: params.offset,
            limit: params.limit,
            sortBy: params.sortBy,
            sortOrder: params.sortOrder,
          },
        }
      );
      const text = truncateIfNeeded(formatTextResponse(data), CHARACTER_LIMIT);
      return { content: [{ type: "text" as const, text }] };
    }
  );

  server.registerTool(
    "ghl_create_media_folder",
    {
      title: "Create GoHighLevel Media Folder",
      description: `Create a new folder in the GoHighLevel media library.

Args:
  - name (string): Folder name
  - locationId (string, optional): Location ID (defaults to configured)
  - parentId (string, optional): Parent folder ID (for nested folders)

Returns: The created folder details.`,
      inputSchema: {
        name: z.string().min(1).describe("Folder name"),
        locationId: z.string().optional().describe("Location ID (defaults to configured)"),
        parentId: z.string().optional().describe("Parent folder ID (for nested folders)"),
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
        altId: locId,
        altType: "location",
        name: params.name,
      };

      if (params.parentId) body.parentId = params.parentId;

      const data = await apiRequest<unknown>(
        "/medias/folder",
        { method: "POST", body }
      );

      return {
        content: [{ type: "text" as const, text: `Media folder created successfully.\n${formatTextResponse(data)}` }],
      };
    }
  );

  server.registerTool(
    "ghl_upload_media",
    {
      title: "Upload GoHighLevel Media File",
      description: `Upload a file to the GoHighLevel media library. Provide a public URL to fetch from.

Args:
  - fileUrl (string): Public URL of the file to upload
  - fileName (string): Name for the uploaded file (include extension)
  - locationId (string, optional): Location ID (defaults to configured)
  - folderId (string, optional): Folder ID to upload into (uploads to root if omitted)

Note: This uploads from a URL. For direct file upload, use the GHL dashboard.

Returns: The uploaded media file details.`,
      inputSchema: {
        fileUrl: z.string().min(1).describe("Public URL of the file to upload"),
        fileName: z.string().min(1).describe("File name with extension"),
        locationId: z.string().optional().describe("Location ID (defaults to configured)"),
        folderId: z.string().optional().describe("Folder ID to upload into"),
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
      const token = getToken();

      // Fetch the file from URL first
      const fileResponse = await fetch(params.fileUrl);
      if (!fileResponse.ok) {
        throw new Error(`Failed to fetch file from URL: ${fileResponse.statusText}`);
      }
      const fileBlob = await fileResponse.blob();

      // Build multipart form data
      const formData = new FormData();
      formData.append("file", fileBlob, params.fileName);
      formData.append("locationId", locId);
      if (params.folderId) formData.append("parentId", params.folderId);

      const response = await fetch(`${API_BASE_URL}/medias/upload-file`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          Version: API_VERSION,
        },
        body: formData,
      });

      if (!response.ok) {
        const errorBody = await response.text();
        throw new Error(`GHL API Error (${response.status}): ${errorBody}`);
      }

      const data = await response.json();
      return {
        content: [{ type: "text" as const, text: `Media uploaded successfully.\n${formatTextResponse(data)}` }],
      };
    }
  );

  server.registerTool(
    "ghl_delete_media",
    {
      title: "Delete GoHighLevel Media File",
      description: `Delete a media file from the GoHighLevel media library. This action is irreversible.

Args:
  - fileId (string): Media file ID to delete

Returns: Confirmation of deletion.`,
      inputSchema: {
        fileId: z.string().min(1).describe("Media file ID to delete"),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async ({ fileId }) => {
      await apiRequest(`/medias/${fileId}`, { method: "DELETE" });
      return {
        content: [{ type: "text" as const, text: `Media file ${fileId} deleted successfully.` }],
      };
    }
  );
}
