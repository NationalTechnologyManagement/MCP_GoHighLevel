import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { apiRequest, getLocationId, formatTextResponse, truncateIfNeeded } from "../services/api-client.js";
import { CHARACTER_LIMIT, DEFAULT_LIMIT } from "../constants.js";
import type { GHLConversation, GHLMessage } from "../types.js";

export function registerConversationTools(server: McpServer): void {
  // Search Conversations
  server.registerTool(
    "ghl_search_conversations",
    {
      title: "Search GoHighLevel Conversations",
      description: `Search and list conversations in GoHighLevel.

Args:
  - locationId (string, optional): Location ID (defaults to configured)
  - contactId (string, optional): Filter by contact ID
  - assignedTo (string, optional): Filter by assigned user ID
  - query (string, optional): Search query string
  - limit (number, optional): Max results (default: 20)
  - lastMessageAfter (string, optional): ISO date - only conversations with messages after this date

Returns: List of conversations with last message preview and metadata.`,
      inputSchema: {
        locationId: z.string().optional().describe("Location ID"),
        contactId: z.string().optional().describe("Filter by contact ID"),
        assignedTo: z.string().optional().describe("Filter by assigned user"),
        query: z.string().optional().describe("Search query"),
        limit: z.number().int().min(1).max(100).default(DEFAULT_LIMIT).describe("Max results"),
        lastMessageAfter: z.string().optional().describe("ISO date filter"),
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
      };

      if (params.contactId) queryParams.contactId = params.contactId;
      if (params.assignedTo) queryParams.assignedTo = params.assignedTo;
      if (params.query) queryParams.query = params.query;
      if (params.lastMessageAfter) queryParams.lastMessageAfter = params.lastMessageAfter;

      const data = await apiRequest<{ conversations: GHLConversation[]; total: number }>(
        "/conversations/search",
        { params: queryParams }
      );

      const result = {
        total: data.total || 0,
        count: data.conversations?.length || 0,
        conversations: (data.conversations || []).map((c) => ({
          id: c.id,
          contactId: c.contactId,
          assignedTo: c.assignedTo,
          lastMessageBody: c.lastMessageBody,
          lastMessageDate: c.lastMessageDate,
          lastMessageType: c.lastMessageType,
          lastMessageDirection: c.lastMessageDirection,
          unreadCount: c.unreadCount,
          type: c.type,
        })),
      };

      const text = truncateIfNeeded(formatTextResponse(result), CHARACTER_LIMIT);
      return { content: [{ type: "text" as const, text }] };
    }
  );

  // Get Conversation by ID
  server.registerTool(
    "ghl_get_conversation",
    {
      title: "Get GoHighLevel Conversation",
      description: `Get a single conversation by its ID.

Args:
  - conversationId (string): Conversation ID

Returns: Full conversation details.`,
      inputSchema: {
        conversationId: z.string().min(1).describe("Conversation ID"),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async ({ conversationId }) => {
      const data = await apiRequest<{ conversation: GHLConversation }>(
        `/conversations/${conversationId}`
      );
      return {
        content: [{ type: "text" as const, text: formatTextResponse(data.conversation) }],
      };
    }
  );

  // Get Messages in Conversation
  server.registerTool(
    "ghl_get_messages",
    {
      title: "Get Messages in GoHighLevel Conversation",
      description: `Get messages from a specific conversation.

Args:
  - conversationId (string): Conversation ID
  - limit (number, optional): Max messages to return (default: 20)
  - type (string, optional): Filter by message type (e.g. "SMS", "Email", "WhatsApp")

Returns: List of messages with body, direction, type, and timestamps.`,
      inputSchema: {
        conversationId: z.string().min(1).describe("Conversation ID"),
        limit: z.number().int().min(1).max(100).default(DEFAULT_LIMIT).describe("Max messages"),
        type: z.string().optional().describe("Filter by message type (SMS, Email, etc.)"),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (params) => {
      const queryParams: Record<string, string | number | boolean | undefined> = {
        limit: params.limit,
      };
      if (params.type) queryParams.type = params.type;

      const data = await apiRequest<{ messages: GHLMessage[]; total: number }>(
        `/conversations/${params.conversationId}/messages`,
        { params: queryParams }
      );

      const result = {
        total: data.total || 0,
        count: data.messages?.length || 0,
        messages: (data.messages || []).map((m) => ({
          id: m.id,
          body: m.body,
          type: m.type,
          direction: m.direction,
          status: m.status,
          dateAdded: m.dateAdded,
          contactId: m.contactId,
        })),
      };

      const text = truncateIfNeeded(formatTextResponse(result), CHARACTER_LIMIT);
      return { content: [{ type: "text" as const, text }] };
    }
  );

  // Send Message
  server.registerTool(
    "ghl_send_message",
    {
      title: "Send Message via GoHighLevel",
      description: `Send a message (SMS, Email, etc.) through GoHighLevel.

Args:
  - contactId (string): Contact ID to send to
  - type (string): Message type - "SMS", "Email", "WhatsApp", "GMB", "IG", "FB", "Live_Chat"
  - message (string): Message body (text for SMS/WhatsApp, HTML for Email)
  - subject (string, optional): Email subject (required for Email type)
  - conversationId (string, optional): Existing conversation ID
  - emailFrom (string, optional): From name for emails
  - html (string, optional): HTML body for emails (overrides message for Email type)

Returns: The sent message details.`,
      inputSchema: {
        contactId: z.string().min(1).describe("Contact ID to send to"),
        type: z.enum(["SMS", "Email", "WhatsApp", "GMB", "IG", "FB", "Live_Chat"]).describe("Message type"),
        message: z.string().min(1).describe("Message body"),
        subject: z.string().optional().describe("Email subject (required for Email)"),
        conversationId: z.string().optional().describe("Existing conversation ID"),
        emailFrom: z.string().optional().describe("From name for emails"),
        html: z.string().optional().describe("HTML body for emails"),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: true,
      },
    },
    async (params) => {
      const body: Record<string, unknown> = {
        contactId: params.contactId,
        type: params.type,
      };

      if (params.type === "Email") {
        if (!params.subject) {
          return {
            isError: true,
            content: [
              { type: "text" as const, text: "Error: 'subject' is required when sending Email type messages." },
            ],
          };
        }
        body.subject = params.subject;
        body.html = params.html || params.message;
        body.emailFrom = params.emailFrom;
      } else {
        body.message = params.message;
      }

      if (params.conversationId) body.conversationId = params.conversationId;

      const data = await apiRequest<{ message: GHLMessage; conversationId: string }>(
        "/conversations/messages",
        { method: "POST", body }
      );

      return {
        content: [
          {
            type: "text" as const,
            text: `Message sent successfully.\nConversation ID: ${data.conversationId}\n${formatTextResponse(data.message)}`,
          },
        ],
      };
    }
  );

  // Update Message Status
  server.registerTool(
    "ghl_update_message_status",
    {
      title: "Update GoHighLevel Message Status",
      description: `Update the status of a message (e.g., mark as read).

Args:
  - messageId (string): Message ID
  - status (string): New status (e.g., "read")

Returns: Updated message status.`,
      inputSchema: {
        messageId: z.string().min(1).describe("Message ID"),
        status: z.string().min(1).describe("New status (e.g. 'read')"),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async ({ messageId, status }) => {
      const data = await apiRequest<Record<string, unknown>>(
        `/conversations/messages/${messageId}/status`,
        { method: "PUT", body: { status } }
      );
      return {
        content: [{ type: "text" as const, text: formatTextResponse(data) }],
      };
    }
  );
}
