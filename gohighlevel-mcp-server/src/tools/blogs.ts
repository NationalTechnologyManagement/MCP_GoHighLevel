import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { apiRequest, getLocationId, formatTextResponse, truncateIfNeeded } from "../services/api-client.js";
import { CHARACTER_LIMIT, DEFAULT_LIMIT } from "../constants.js";

export function registerBlogTools(server: McpServer): void {
  server.registerTool(
    "ghl_list_blogs",
    {
      title: "List GoHighLevel Blogs",
      description: `List all blog sites in a GoHighLevel location.

Args:
  - locationId (string, optional): Location ID (defaults to configured)
  - limit (number, optional): Max results (default: 10)
  - skip (number, optional): Number of results to skip (default: 0)
  - searchTerm (string, optional): Search for a blog by name

Returns: List of blog sites with their IDs. Use the blog ID when creating posts.`,
      inputSchema: {
        locationId: z.string().optional().describe("Location ID (defaults to configured)"),
        limit: z.number().int().min(1).max(100).default(10).describe("Max results"),
        skip: z.number().int().min(0).default(0).describe("Number of results to skip"),
        searchTerm: z.string().optional().describe("Search for a blog by name"),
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
        "/blogs/site/all",
        {
          params: {
            locationId: locId,
            limit: params.limit,
            skip: params.skip,
            searchTerm: params.searchTerm,
          },
        }
      );
      const text = truncateIfNeeded(formatTextResponse(data), CHARACTER_LIMIT);
      return { content: [{ type: "text" as const, text }] };
    }
  );

  server.registerTool(
    "ghl_list_blog_posts",
    {
      title: "List GoHighLevel Blog Posts",
      description: `List blog posts in a GoHighLevel location.

Args:
  - blogId (string): Blog ID (required — get this from ghl_list_blogs)
  - locationId (string, optional): Location ID (defaults to configured)
  - limit (number, optional): Max results (default: 20)
  - offset (number, optional): Pagination offset (default: 0)
  - searchTerm (string, optional): Search for a post by name
  - status (string, optional): Filter by status: ALL, PUBLISHED, SCHEDULED, ARCHIVED, or DRAFT

Returns: List of blog posts.`,
      inputSchema: {
        blogId: z.string().min(1).describe("Blog ID (required)"),
        locationId: z.string().optional().describe("Location ID (defaults to configured)"),
        limit: z.number().int().min(1).max(100).default(DEFAULT_LIMIT).describe("Max results"),
        offset: z.number().int().min(0).default(0).describe("Pagination offset"),
        searchTerm: z.string().optional().describe("Search for a post by name"),
        status: z.enum(["ALL", "PUBLISHED", "SCHEDULED", "ARCHIVED", "DRAFT"]).optional().describe("Filter by status"),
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
        "/blogs/posts/all",
        {
          params: {
            locationId: locId,
            blogId: params.blogId,
            limit: params.limit,
            offset: params.offset,
            searchTerm: params.searchTerm,
            status: params.status,
          },
        }
      );
      const text = truncateIfNeeded(formatTextResponse(data), CHARACTER_LIMIT);
      return { content: [{ type: "text" as const, text }] };
    }
  );

  server.registerTool(
    "ghl_get_blog_post",
    {
      title: "Get GoHighLevel Blog Post",
      description: `Get a single blog post by ID.

Args:
  - postId (string): Blog post ID

Returns: Full blog post details including content, author, and metadata.`,
      inputSchema: {
        postId: z.string().min(1).describe("Blog post ID"),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async ({ postId }) => {
      const data = await apiRequest<unknown>(`/blogs/posts/${postId}`);
      return {
        content: [{ type: "text" as const, text: formatTextResponse(data) }],
      };
    }
  );

  server.registerTool(
    "ghl_create_blog_post",
    {
      title: "Create GoHighLevel Blog Post",
      description: `Create a new blog post.

Args:
  - blogId (string): Blog ID — the blog site container (get from ghl_list_blogs)
  - title (string): Post title
  - locationId (string, optional): Location ID (defaults to configured)
  - rawHTML (string, optional): Post content as raw HTML
  - description (string, optional): Short description of the post
  - status (string, optional): Post status: DRAFT, PUBLISHED, SCHEDULED, or ARCHIVED (default: DRAFT)
  - author (string, optional): Author ID (get from ghl_list_blog_authors)
  - categories (string[], optional): Array of category IDs (get from ghl_list_blog_categories)
  - tags (string[], optional): Post tags
  - imageUrl (string, optional): Featured image URL
  - imageAltText (string, optional): Alt text for the blog image
  - urlSlug (string, optional): URL slug for the post
  - canonicalLink (string, optional): Canonical URL
  - publishedAt (string, optional): ISO timestamp — required for SCHEDULED status

Returns: The created blog post.`,
      inputSchema: {
        blogId: z.string().min(1).describe("Blog ID — the blog site container (get from ghl_list_blogs)"),
        title: z.string().min(1).describe("Post title"),
        locationId: z.string().optional().describe("Location ID (defaults to configured)"),
        rawHTML: z.string().optional().describe("Post content as raw HTML"),
        description: z.string().optional().describe("Short description of the post"),
        status: z.enum(["DRAFT", "PUBLISHED", "SCHEDULED", "ARCHIVED"]).default("DRAFT").describe("Post status"),
        author: z.string().optional().describe("Author ID (get from ghl_list_blog_authors)"),
        categories: z.array(z.string()).optional().describe("Array of category IDs"),
        tags: z.array(z.string()).optional().describe("Post tags"),
        imageUrl: z.string().optional().describe("Featured image URL"),
        imageAltText: z.string().optional().describe("Alt text for the blog image"),
        urlSlug: z.string().optional().describe("URL slug for the post"),
        canonicalLink: z.string().optional().describe("Canonical URL"),
        publishedAt: z.string().optional().describe("ISO timestamp — required for SCHEDULED status"),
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
      const { locationId: _loc, ...fields } = params;
      const body: Record<string, unknown> = { locationId: locId };
      for (const [key, value] of Object.entries(fields)) {
        if (value !== undefined) body[key] = value;
      }
      const data = await apiRequest<unknown>(
        "/blogs/posts",
        { method: "POST", body }
      );
      return {
        content: [{ type: "text" as const, text: `Blog post created successfully.\n${formatTextResponse(data)}` }],
      };
    }
  );

  server.registerTool(
    "ghl_update_blog_post",
    {
      title: "Update GoHighLevel Blog Post",
      description: `Update an existing blog post.

Args:
  - postId (string): Blog post ID to update
  - blogId (string, optional): Blog ID — the blog site container
  - locationId (string, optional): Location ID (defaults to configured)
  - title, rawHTML, description, status, author, categories, tags, imageUrl, imageAltText, urlSlug, wordCount, canonicalLink, publishedAt (all optional): Fields to update

Returns: The updated blog post.`,
      inputSchema: {
        postId: z.string().min(1).describe("Blog post ID to update"),
        blogId: z.string().optional().describe("Blog ID — the blog site container"),
        locationId: z.string().optional().describe("Location ID (defaults to configured)"),
        title: z.string().optional().describe("Post title"),
        rawHTML: z.string().optional().describe("Post content as raw HTML"),
        description: z.string().optional().describe("Short description of the post"),
        status: z.enum(["DRAFT", "PUBLISHED", "SCHEDULED", "ARCHIVED"]).optional().describe("Post status"),
        author: z.string().optional().describe("Author ID (get from ghl_list_blog_authors)"),
        categories: z.array(z.string()).optional().describe("Array of category IDs"),
        tags: z.array(z.string()).optional().describe("Post tags"),
        imageUrl: z.string().optional().describe("Featured image URL"),
        imageAltText: z.string().optional().describe("Alt text for the blog image"),
        urlSlug: z.string().optional().describe("URL slug for the post"),
        wordCount: z.number().optional().describe("Word count"),
        canonicalLink: z.string().optional().describe("Canonical URL"),
        publishedAt: z.string().optional().describe("ISO timestamp — required for SCHEDULED status"),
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
      const { postId, locationId: _loc, ...updateFields } = params;
      const body: Record<string, unknown> = { locationId: locId };
      for (const [key, value] of Object.entries(updateFields)) {
        if (value !== undefined) body[key] = value;
      }
      const data = await apiRequest<unknown>(
        `/blogs/posts/${postId}`,
        { method: "PUT", body }
      );
      return {
        content: [{ type: "text" as const, text: `Blog post updated successfully.\n${formatTextResponse(data)}` }],
      };
    }
  );

  server.registerTool(
    "ghl_list_blog_authors",
    {
      title: "List GoHighLevel Blog Authors",
      description: `List all blog authors in a location.

Args:
  - locationId (string, optional): Location ID (defaults to configured)
  - limit (number, optional): Max results (default: 10)
  - offset (number, optional): Pagination offset (default: 0)

Returns: List of blog authors.`,
      inputSchema: {
        locationId: z.string().optional().describe("Location ID (defaults to configured)"),
        limit: z.number().int().min(1).max(100).default(10).describe("Max results"),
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
      const data = await apiRequest<unknown>(
        "/blogs/authors",
        { params: { locationId: locId, limit: params.limit, offset: params.offset } }
      );
      const text = truncateIfNeeded(formatTextResponse(data), CHARACTER_LIMIT);
      return { content: [{ type: "text" as const, text }] };
    }
  );

  server.registerTool(
    "ghl_list_blog_categories",
    {
      title: "List GoHighLevel Blog Categories",
      description: `List all blog categories in a location.

Args:
  - locationId (string, optional): Location ID (defaults to configured)
  - limit (number, optional): Max results (default: 10)
  - offset (number, optional): Pagination offset (default: 0)

Returns: List of blog categories.`,
      inputSchema: {
        locationId: z.string().optional().describe("Location ID (defaults to configured)"),
        limit: z.number().int().min(1).max(100).default(10).describe("Max results"),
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
      const data = await apiRequest<unknown>(
        "/blogs/categories",
        { params: { locationId: locId, limit: params.limit, offset: params.offset } }
      );
      const text = truncateIfNeeded(formatTextResponse(data), CHARACTER_LIMIT);
      return { content: [{ type: "text" as const, text }] };
    }
  );

  server.registerTool(
    "ghl_check_url_slug",
    {
      title: "Check GoHighLevel Blog URL Slug",
      description: `Check if a blog post URL slug already exists.

Args:
  - urlSlug (string): The URL slug to check
  - locationId (string, optional): Location ID (defaults to configured)
  - postId (string, optional): Post ID to exclude from the check (for updates)

Returns: Whether the slug exists or not.`,
      inputSchema: {
        urlSlug: z.string().min(1).describe("The URL slug to check"),
        locationId: z.string().optional().describe("Location ID (defaults to configured)"),
        postId: z.string().optional().describe("Post ID to exclude from the check (for updates)"),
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
      const data = await apiRequest<{ exists: boolean }>(
        "/blogs/posts/url-slug-exists",
        {
          params: {
            urlSlug: params.urlSlug,
            locationId: locId,
            postId: params.postId,
          },
        }
      );
      return {
        content: [{ type: "text" as const, text: formatTextResponse(data) }],
      };
    }
  );
}
