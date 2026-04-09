import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { apiRequest, getLocationId, formatTextResponse, truncateIfNeeded } from "../services/api-client.js";
import { CHARACTER_LIMIT, DEFAULT_LIMIT } from "../constants.js";

// ==================== HELPER ====================

function socialBase(locationId?: string): string {
  const locId = locationId || getLocationId();
  if (!locId) {
    throw new Error("Location ID is required for Social Planner. Set it via ghl_configure or pass locationId.");
  }
  return `/social-media-posting/${locId}`;
}

// ==================== TYPES ====================

interface SocialPost {
  id: string;
  locationId: string;
  accountIds?: string[];
  summary?: string;
  status?: string;
  type?: string;
  postType?: string;
  media?: Array<{ url: string; type: string }>;
  publishedAt?: string;
  tags?: string[];
  categoryId?: string;
  createdAt?: string;
  updatedAt?: string;
  [key: string]: unknown;
}

interface SocialAccount {
  id: string;
  locationId: string;
  name?: string;
  avatar?: string;
  type?: string;
  platform?: string;
  isActive?: boolean;
  [key: string]: unknown;
}

// ==================== REGISTRATION ====================

export function registerSocialPlannerTools(server: McpServer): void {
  // ==================== POSTS ====================

  server.registerTool(
    "ghl_social_get_posts",
    {
      title: "Get Social Planner Posts",
      description: `List and filter social media posts in GoHighLevel Social Planner.

Args:
  - locationId (string, optional): Location ID (defaults to configured)
  - type (string, optional): Filter by post type - "post", "story", "reel"
  - status (string, optional): Filter by status - "draft", "scheduled", "published", "failed", "in_review", "in_progress", "review_failed"
  - accountIds (string[], optional): Filter by social account IDs
  - fromDate (string, optional): Start date filter (ISO 8601)
  - toDate (string, optional): End date filter (ISO 8601)
  - includeUsers (boolean, optional): Include user info in response
  - skip (number, optional): Number of records to skip (default: 0)
  - limit (number, optional): Max results (default: 20)

Returns: List of social posts with content, status, schedule, and platform info.`,
      inputSchema: {
        locationId: z.string().optional().describe("Location ID"),
        type: z.enum(["post", "story", "reel"]).optional().describe("Post type filter"),
        status: z.enum(["draft", "scheduled", "published", "failed", "in_review", "in_progress", "review_failed"]).optional().describe("Status filter"),
        accountIds: z.array(z.string()).optional().describe("Filter by social account IDs"),
        fromDate: z.string().optional().describe("Start date (ISO 8601)"),
        toDate: z.string().optional().describe("End date (ISO 8601)"),
        includeUsers: z.boolean().optional().describe("Include user info"),
        skip: z.number().int().min(0).default(0).describe("Records to skip"),
        limit: z.number().int().min(1).max(100).default(DEFAULT_LIMIT).describe("Max results"),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (params) => {
      const base = socialBase(params.locationId);
      const body: Record<string, unknown> = {
        skip: String(params.skip),
        limit: String(params.limit),
      };

      if (params.type) body.type = params.type;
      if (params.accountIds) body.accountIds = params.accountIds;
      if (params.fromDate) body.fromDate = params.fromDate;
      if (params.toDate) body.toDate = params.toDate;
      if (params.includeUsers !== undefined) body.includeUsers = params.includeUsers;

      // Status is sent as a query param, not in the body
      const queryParams: Record<string, string> = {};
      if (params.status) queryParams.status = params.status;

      const data = await apiRequest<{ posts: SocialPost[]; total?: number }>(
        `${base}/posts/list`,
        { method: "POST", body, params: queryParams }
      );

      const result = {
        total: data.total || 0,
        count: data.posts?.length || 0,
        posts: (data.posts || []).map(formatPost),
      };

      const text = truncateIfNeeded(formatTextResponse(result), CHARACTER_LIMIT);
      return { content: [{ type: "text" as const, text }] };
    }
  );

  server.registerTool(
    "ghl_social_get_post",
    {
      title: "Get Single Social Planner Post",
      description: `Get a single social media post by its ID.

Args:
  - postId (string): Post ID
  - locationId (string, optional): Location ID

Returns: Full post details including content, media, status, and platform accounts.`,
      inputSchema: {
        postId: z.string().min(1).describe("Post ID"),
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
      const base = socialBase(params.locationId);
      const data = await apiRequest<{ post: SocialPost }>(
        `${base}/posts/${params.postId}`
      );
      return {
        content: [{ type: "text" as const, text: formatTextResponse(data.post) }],
      };
    }
  );

  server.registerTool(
    "ghl_social_create_post",
    {
      title: "Create Social Planner Post",
      description: `Create a new social media post in GoHighLevel Social Planner.

Supports Facebook, Instagram, LinkedIn, Google Business, TikTok, and Twitter/X.
All posts are created as drafts for safety — publish manually in GHL.

Platform limitations apply (e.g., max 10 images per carousel, 1 min video limits).
You can create customized posts per channel by calling this tool multiple times with different summaries and account IDs.

Args:
  - userId (string): GHL user ID of the person creating the post
  - accountIds (string[]): Social account IDs to post to (get from ghl_social_get_accounts)
  - summary (string): Post caption/text content
  - media (object[], optional): Media attachments as [{url: "...", type: "image/jpeg"}] with full MIME types
  - postType (string, optional): "post", "story", or "reel" (default: "post")
  - tags (string[], optional): Tags for organizing the post
  - categoryId (string, optional): Category ID for the post
  - ogTags (object, optional): Open Graph tags { title, description, image, url }
  - locationId (string, optional): Location ID

Returns: The created post with its ID and status.`,
      inputSchema: {
        userId: z.string().min(1).describe("GHL user ID of the person creating the post"),
        accountIds: z.array(z.string()).min(1).describe("Social account IDs to post to"),
        summary: z.string().min(1).describe("Post caption/text content"),
        media: z.array(z.object({ url: z.string(), type: z.string() })).optional().describe("Media attachments, e.g. [{url: '...', type: 'image/jpeg'}]"),
        status: z.enum(["draft"]).default("draft").describe("Post status (draft only for safety)"),
        postType: z.enum(["post", "story", "reel"]).default("post").describe("Post type"),
        tags: z.array(z.string()).optional().describe("Tags"),
        categoryId: z.string().optional().describe("Category ID"),
        ogTags: z.object({
          title: z.string().optional(),
          description: z.string().optional(),
          image: z.string().optional(),
          url: z.string().optional(),
        }).optional().describe("Open Graph tags"),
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
      const base = socialBase(params.locationId);
      const body: Record<string, unknown> = {
        userId: params.userId,
        accountIds: params.accountIds,
        summary: params.summary,
        status: params.status,
        type: params.postType,
      };

      if (params.media) body.media = params.media;
      if (params.tags) body.tags = params.tags;
      if (params.categoryId) body.categoryId = params.categoryId;
      if (params.ogTags) body.ogTags = params.ogTags;

      const data = await apiRequest<{ post: SocialPost }>(
        `${base}/posts`,
        { method: "POST", body }
      );

      return {
        content: [
          {
            type: "text" as const,
            text: `Social post created successfully.\n${formatTextResponse(data.post)}`,
          },
        ],
      };
    }
  );

  server.registerTool(
    "ghl_social_edit_post",
    {
      title: "Edit Social Planner Post",
      description: `Update an existing social media post. Can modify content, media, or status.

Args:
  - postId (string): Post ID to edit
  - userId (string, optional): GHL user ID
  - summary (string, optional): Updated caption/text
  - media (object[], optional): Updated media as [{url: "...", type: "image/jpeg"}]
  - status (string, optional): Status (draft only for safety)
  - accountIds (string[], optional): Updated account IDs
  - postType (string, optional): "post", "story", or "reel"
  - tags (string[], optional): Updated tags
  - categoryId (string, optional): Updated category
  - locationId (string, optional): Location ID

Returns: The updated post.`,
      inputSchema: {
        postId: z.string().min(1).describe("Post ID to edit"),
        userId: z.string().optional().describe("GHL user ID"),
        summary: z.string().optional().describe("Updated caption/text"),
        media: z.array(z.object({ url: z.string(), type: z.string() })).optional().describe("Updated media, e.g. [{url: '...', type: 'image/jpeg'}]"),
        status: z.enum(["draft"]).optional().describe("New status (draft only for safety)"),
        accountIds: z.array(z.string()).optional().describe("Updated account IDs"),
        postType: z.enum(["post", "story", "reel"]).optional().describe("Post type"),
        tags: z.array(z.string()).optional().describe("Updated tags"),
        categoryId: z.string().optional().describe("Updated category ID"),
        locationId: z.string().optional().describe("Location ID"),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (params) => {
      const base = socialBase(params.locationId);
      const body: Record<string, unknown> = {};

      if (params.userId !== undefined) body.userId = params.userId;
      if (params.summary !== undefined) body.summary = params.summary;
      if (params.media !== undefined) body.media = params.media;
      if (params.status !== undefined) body.status = params.status;
      if (params.accountIds !== undefined) body.accountIds = params.accountIds;
      if (params.postType !== undefined) body.type = params.postType;
      if (params.tags !== undefined) body.tags = params.tags;
      if (params.categoryId !== undefined) body.categoryId = params.categoryId;

      const data = await apiRequest<{ post: SocialPost }>(
        `${base}/posts/${params.postId}`,
        { method: "PUT", body }
      );

      return {
        content: [
          {
            type: "text" as const,
            text: `Social post updated successfully.\n${formatTextResponse(data.post)}`,
          },
        ],
      };
    }
  );

  server.registerTool(
    "ghl_social_delete_post",
    {
      title: "Delete Social Planner Post",
      description: `Delete a single social media post. Irreversible.

Args:
  - postId (string): Post ID to delete
  - locationId (string, optional): Location ID

Returns: Confirmation.`,
      inputSchema: {
        postId: z.string().min(1).describe("Post ID to delete"),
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
      const base = socialBase(params.locationId);
      await apiRequest(`${base}/posts/${params.postId}`, { method: "DELETE" });
      return {
        content: [
          { type: "text" as const, text: `Social post ${params.postId} deleted successfully.` },
        ],
      };
    }
  );

  server.registerTool(
    "ghl_social_bulk_delete_posts",
    {
      title: "Bulk Delete Social Planner Posts",
      description: `Delete multiple social media posts at once. Irreversible.

Args:
  - postIds (string[]): Array of post IDs to delete
  - locationId (string, optional): Location ID

Returns: Confirmation of bulk deletion.`,
      inputSchema: {
        postIds: z.array(z.string()).min(1).describe("Post IDs to delete"),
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
      const base = socialBase(params.locationId);
      await apiRequest(`${base}/posts/bulk-delete`, {
        method: "POST",
        body: { postIds: params.postIds },
      });
      return {
        content: [
          { type: "text" as const, text: `${params.postIds.length} social posts deleted successfully.` },
        ],
      };
    }
  );

  // ==================== ACCOUNTS ====================

  server.registerTool(
    "ghl_social_get_accounts",
    {
      title: "Get Social Planner Accounts",
      description: `List all connected social media accounts for a location. Returns account IDs needed for creating posts.

Supported platforms: Facebook, Instagram, LinkedIn, Google Business, TikTok, Twitter/X.

Args:
  - locationId (string, optional): Location ID

Returns: List of connected social accounts with platform, name, and status.`,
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
      const base = socialBase(params.locationId);
      const data = await apiRequest<unknown>(
        `${base}/accounts`
      );

      let accounts: SocialAccount[] = [];
      if (Array.isArray(data)) {
        accounts = data as SocialAccount[];
      } else if (data && typeof data === "object") {
        const d = data as Record<string, unknown>;
        // Primary: { results: { accounts: [...] } }
        if (d.results && typeof d.results === "object" && !Array.isArray(d.results)) {
          const nested = d.results as Record<string, unknown>;
          if (Array.isArray(nested.accounts)) {
            accounts = nested.accounts as SocialAccount[];
          }
        }
        // Secondary fallback only when d.results is absent
        if (accounts.length === 0 && !d.results) {
          for (const key of ["accounts", "data", "profiles", "items", "rows"]) {
            if (Array.isArray(d[key])) {
              accounts = d[key] as SocialAccount[];
              break;
            }
          }
        }
      }

      const result = accounts.map((a) => {
        // Extract internal connected account doc ID (first segment of composite id)
        // Format: {connectedAccountId}_{locationId}_{platformProfileId}_{type?}
        // The connectedAccountId is needed for the statistics endpoint's profileIds param
        const connectedAccountId = typeof a.id === "string" ? a.id.split("_")[0] : undefined;
        return {
          id: a.id,
          connectedAccountId,
          name: a.name,
          platform: a.platform || a.type,
          avatar: a.avatar,
          isActive: a.isActive,
          ...(accounts.length === 0 && data ? { _debug_response_keys: Object.keys(data as object) } : {}),
        };
      });

      return {
        content: [{ type: "text" as const, text: formatTextResponse(result) }],
      };
    }
  );

  server.registerTool(
    "ghl_social_delete_account",
    {
      title: "Delete Social Planner Account",
      description: `Disconnect/delete a social media account from the location. Irreversible.

Args:
  - accountId (string): Social account ID to delete
  - locationId (string, optional): Location ID

Returns: Confirmation.`,
      inputSchema: {
        accountId: z.string().min(1).describe("Social account ID"),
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
      const base = socialBase(params.locationId);
      await apiRequest(`${base}/accounts/${params.accountId}`, { method: "DELETE" });
      return {
        content: [
          { type: "text" as const, text: `Social account ${params.accountId} disconnected successfully.` },
        ],
      };
    }
  );

  // ==================== CATEGORIES ====================

  server.registerTool(
    "ghl_social_get_categories",
    {
      title: "Get Social Planner Categories",
      description: `List post categories for a location. Categories help organize social posts.

Args:
  - locationId (string, optional): Location ID

Returns: List of categories.`,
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
      const base = socialBase(params.locationId);
      const data = await apiRequest<Record<string, unknown>>(`${base}/categories`);
      return {
        content: [{ type: "text" as const, text: formatTextResponse(data) }],
      };
    }
  );

  // ==================== TAGS ====================

  server.registerTool(
    "ghl_social_get_tags",
    {
      title: "Get Social Planner Tags",
      description: `List tags used in social planner posts for a location.

Args:
  - locationId (string, optional): Location ID

Returns: List of tags.`,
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
      const base = socialBase(params.locationId);
      const data = await apiRequest<Record<string, unknown>>(`${base}/tags`);
      return {
        content: [{ type: "text" as const, text: formatTextResponse(data) }],
      };
    }
  );

  // ==================== STATISTICS ====================

  server.registerTool(
    "ghl_social_get_statistics",
    {
      title: "Get Social Planner Statistics",
      description: `Get posting statistics and analytics for social media accounts. Returns last 7 days vs prior 7 days. Does NOT support date filtering.

IMPORTANT: profileIds must be the connectedAccountId values returned by ghl_social_get_accounts (the "connectedAccountId" field, which is the first segment of the composite account "id"). Do NOT use the full composite "id" string.

Args:
  - locationId (string, optional): Location ID
  - profileIds (string[]): Connected account IDs (use connectedAccountId from ghl_social_get_accounts)

Returns: Statistics including posts, likes, followers, impressions, comments, reach, engagement, demographics.`,
      inputSchema: {
        locationId: z.string().optional().describe("Location ID"),
        profileIds: z.array(z.string()).min(1).describe("Connected account IDs (use connectedAccountId from ghl_social_get_accounts)"),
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
      if (!locId) throw new Error("locationId required");

      const body: Record<string, unknown> = {
        profileIds: params.profileIds,
      };

      const data = await apiRequest<Record<string, unknown>>(
        `/social-media-posting/statistics`,
        { method: "POST", body, params: { locationId: locId } }
      );

      const text = truncateIfNeeded(formatTextResponse(data), CHARACTER_LIMIT);
      return { content: [{ type: "text" as const, text }] };
    }
  );

  // ==================== CSV IMPORT ====================

  server.registerTool(
    "ghl_social_get_csv_posts",
    {
      title: "Get Social Planner CSV Import History",
      description: `Get CSV import history for social planner posts.

Args:
  - locationId (string, optional): Location ID

Returns: List of CSV imports with status.`,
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
      const base = socialBase(params.locationId);
      const data = await apiRequest<Record<string, unknown>>(`${base}/csv`);
      return {
        content: [{ type: "text" as const, text: formatTextResponse(data) }],
      };
    }
  );
}

// ==================== FORMAT HELPERS ====================

function formatPost(p: SocialPost): Record<string, unknown> {
  return {
    id: p.id,
    summary: p.summary,
    status: p.status,
    type: p.type || p.postType,
    accountIds: p.accountIds,
    media: p.media,
    publishedAt: p.publishedAt,
    tags: p.tags,
    categoryId: p.categoryId,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}
