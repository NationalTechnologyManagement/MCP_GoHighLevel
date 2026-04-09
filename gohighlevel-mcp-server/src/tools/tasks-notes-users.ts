import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { apiRequest, getLocationId, formatTextResponse, truncateIfNeeded } from "../services/api-client.js";
import { CHARACTER_LIMIT } from "../constants.js";
import type { GHLTask, GHLNote, GHLUser } from "../types.js";

export function registerTaskNoteUserTools(server: McpServer): void {
  // ==================== TASKS ====================

  server.registerTool(
    "ghl_get_tasks",
    {
      title: "Get GoHighLevel Contact Tasks",
      description: `Get tasks for a specific contact.

Args:
  - contactId (string): Contact ID

Returns: List of tasks with title, due date, completion status.`,
      inputSchema: {
        contactId: z.string().min(1).describe("Contact ID"),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async ({ contactId }) => {
      const data = await apiRequest<{ tasks: GHLTask[] }>(
        `/contacts/${contactId}/tasks`
      );

      const result = (data.tasks || []).map((t) => ({
        id: t.id,
        title: t.title,
        body: t.body,
        dueDate: t.dueDate,
        completed: t.completed,
        assignedTo: t.assignedTo,
        dateAdded: t.dateAdded,
      }));

      const text = truncateIfNeeded(formatTextResponse(result), CHARACTER_LIMIT);
      return { content: [{ type: "text" as const, text }] };
    }
  );

  server.registerTool(
    "ghl_create_task",
    {
      title: "Create GoHighLevel Task",
      description: `Create a task for a contact.

Args:
  - contactId (string): Contact ID
  - title (string): Task title
  - body (string, optional): Task description
  - dueDate (string, optional): Due date (ISO 8601)
  - assignedTo (string, optional): User ID to assign
  - completed (boolean, optional): Completion status (default: false)

Returns: The created task.`,
      inputSchema: {
        contactId: z.string().min(1).describe("Contact ID"),
        title: z.string().min(1).describe("Task title"),
        body: z.string().optional().describe("Task description"),
        dueDate: z.string().optional().describe("Due date (ISO 8601)"),
        assignedTo: z.string().optional().describe("Assigned user ID"),
        completed: z.boolean().default(false).describe("Completion status"),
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
        title: params.title,
        completed: params.completed,
      };

      if (params.body) body.body = params.body;
      if (params.dueDate) body.dueDate = params.dueDate;
      if (params.assignedTo) body.assignedTo = params.assignedTo;

      const data = await apiRequest<{ task: GHLTask }>(
        `/contacts/${params.contactId}/tasks`,
        { method: "POST", body }
      );

      return {
        content: [
          {
            type: "text" as const,
            text: `Task created successfully.\n${formatTextResponse(data.task)}`,
          },
        ],
      };
    }
  );

  server.registerTool(
    "ghl_update_task",
    {
      title: "Update GoHighLevel Task",
      description: `Update a task for a contact.

Args:
  - contactId (string): Contact ID
  - taskId (string): Task ID
  - title, body, dueDate, assignedTo, completed (all optional)

Returns: The updated task.`,
      inputSchema: {
        contactId: z.string().min(1).describe("Contact ID"),
        taskId: z.string().min(1).describe("Task ID"),
        title: z.string().optional().describe("New title"),
        body: z.string().optional().describe("New description"),
        dueDate: z.string().optional().describe("New due date"),
        assignedTo: z.string().optional().describe("New assigned user"),
        completed: z.boolean().optional().describe("Completion status"),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (params) => {
      const { contactId, taskId, ...updateFields } = params;
      const body: Record<string, unknown> = {};

      for (const [key, value] of Object.entries(updateFields)) {
        if (value !== undefined) body[key] = value;
      }

      const data = await apiRequest<{ task: GHLTask }>(
        `/contacts/${contactId}/tasks/${taskId}`,
        { method: "PUT", body }
      );

      return {
        content: [
          {
            type: "text" as const,
            text: `Task updated successfully.\n${formatTextResponse(data.task)}`,
          },
        ],
      };
    }
  );

  server.registerTool(
    "ghl_delete_task",
    {
      title: "Delete GoHighLevel Task",
      description: `Delete a task. Irreversible.

Args:
  - contactId (string): Contact ID
  - taskId (string): Task ID

Returns: Confirmation.`,
      inputSchema: {
        contactId: z.string().min(1).describe("Contact ID"),
        taskId: z.string().min(1).describe("Task ID"),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async ({ contactId, taskId }) => {
      await apiRequest(`/contacts/${contactId}/tasks/${taskId}`, { method: "DELETE" });
      return {
        content: [{ type: "text" as const, text: `Task ${taskId} deleted successfully.` }],
      };
    }
  );

  // ==================== NOTES ====================

  server.registerTool(
    "ghl_get_notes",
    {
      title: "Get GoHighLevel Contact Notes",
      description: `Get notes for a specific contact.

Args:
  - contactId (string): Contact ID

Returns: List of notes with body and timestamps.`,
      inputSchema: {
        contactId: z.string().min(1).describe("Contact ID"),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async ({ contactId }) => {
      const data = await apiRequest<{ notes: GHLNote[] }>(
        `/contacts/${contactId}/notes`
      );

      const result = (data.notes || []).map((n) => ({
        id: n.id,
        body: n.body,
        userId: n.userId,
        dateAdded: n.dateAdded,
      }));

      const text = truncateIfNeeded(formatTextResponse(result), CHARACTER_LIMIT);
      return { content: [{ type: "text" as const, text }] };
    }
  );

  server.registerTool(
    "ghl_create_note",
    {
      title: "Create GoHighLevel Note",
      description: `Create a note on a contact.

Args:
  - contactId (string): Contact ID
  - body (string): Note content
  - userId (string, optional): User ID who created the note

Returns: The created note.`,
      inputSchema: {
        contactId: z.string().min(1).describe("Contact ID"),
        body: z.string().min(1).describe("Note content"),
        userId: z.string().optional().describe("User ID"),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: true,
      },
    },
    async (params) => {
      const reqBody: Record<string, unknown> = { body: params.body };
      if (params.userId) reqBody.userId = params.userId;

      const data = await apiRequest<{ note: GHLNote }>(
        `/contacts/${params.contactId}/notes`,
        { method: "POST", body: reqBody }
      );

      return {
        content: [
          {
            type: "text" as const,
            text: `Note created successfully.\n${formatTextResponse(data.note)}`,
          },
        ],
      };
    }
  );

  server.registerTool(
    "ghl_update_note",
    {
      title: "Update GoHighLevel Note",
      description: `Update an existing note on a contact.

Args:
  - contactId (string): Contact ID
  - noteId (string): Note ID
  - body (string): Updated note content

Returns: The updated note.`,
      inputSchema: {
        contactId: z.string().min(1).describe("Contact ID"),
        noteId: z.string().min(1).describe("Note ID"),
        body: z.string().min(1).describe("Updated note content"),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async ({ contactId, noteId, body }) => {
      const data = await apiRequest<{ note: GHLNote }>(
        `/contacts/${contactId}/notes/${noteId}`,
        { method: "PUT", body: { body } }
      );

      return {
        content: [
          {
            type: "text" as const,
            text: `Note updated successfully.\n${formatTextResponse(data.note)}`,
          },
        ],
      };
    }
  );

  server.registerTool(
    "ghl_delete_note",
    {
      title: "Delete GoHighLevel Note",
      description: `Delete a note from a contact. Irreversible.

Args:
  - contactId (string): Contact ID
  - noteId (string): Note ID

Returns: Confirmation.`,
      inputSchema: {
        contactId: z.string().min(1).describe("Contact ID"),
        noteId: z.string().min(1).describe("Note ID"),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async ({ contactId, noteId }) => {
      await apiRequest(`/contacts/${contactId}/notes/${noteId}`, { method: "DELETE" });
      return {
        content: [{ type: "text" as const, text: `Note ${noteId} deleted successfully.` }],
      };
    }
  );

  // ==================== USERS ====================

  server.registerTool(
    "ghl_list_users",
    {
      title: "List GoHighLevel Users",
      description: `List users (team members) in a GoHighLevel location.

Args:
  - locationId (string, optional): Location ID (defaults to configured)

Returns: List of users with name, email, role, and permissions.`,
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
      const data = await apiRequest<{ users: GHLUser[] }>(
        "/users/",
        { params: { locationId: locId } }
      );

      const result = (data.users || []).map((u) => ({
        id: u.id,
        name: u.name,
        firstName: u.firstName,
        lastName: u.lastName,
        email: u.email,
        phone: u.phone,
        type: u.type,
        role: u.role,
      }));

      return {
        content: [{ type: "text" as const, text: formatTextResponse(result) }],
      };
    }
  );

  server.registerTool(
    "ghl_get_user",
    {
      title: "Get GoHighLevel User",
      description: `Get a single user by ID.

Args:
  - userId (string): User ID

Returns: Full user details.`,
      inputSchema: {
        userId: z.string().min(1).describe("User ID"),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async ({ userId }) => {
      const data = await apiRequest<GHLUser>(`/users/${userId}`);
      return {
        content: [{ type: "text" as const, text: formatTextResponse(data) }],
      };
    }
  );
}
