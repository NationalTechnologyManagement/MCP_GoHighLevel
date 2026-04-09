import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { apiRequest, getLocationId, formatTextResponse, truncateIfNeeded } from "../services/api-client.js";
import { CHARACTER_LIMIT } from "../constants.js";
import type { GHLCalendar, GHLCalendarEvent } from "../types.js";

export function registerCalendarTools(server: McpServer): void {
  // List Calendars
  server.registerTool(
    "ghl_list_calendars",
    {
      title: "List GoHighLevel Calendars",
      description: `List all calendars in a GoHighLevel location.

Args:
  - locationId (string, optional): Location ID (defaults to configured)

Returns: List of calendars with id, name, type, and status.`,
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
      const data = await apiRequest<{ calendars: GHLCalendar[] }>(
        "/calendars/",
        { params: { locationId: locId } }
      );

      const result = (data.calendars || []).map((c) => ({
        id: c.id,
        name: c.name,
        description: c.description,
        calendarType: c.calendarType,
        isActive: c.isActive,
        slug: c.slug,
      }));

      return {
        content: [{ type: "text" as const, text: formatTextResponse(result) }],
      };
    }
  );

  // Get Calendar
  server.registerTool(
    "ghl_get_calendar",
    {
      title: "Get GoHighLevel Calendar",
      description: `Get details of a specific calendar.

Args:
  - calendarId (string): Calendar ID

Returns: Full calendar details.`,
      inputSchema: {
        calendarId: z.string().min(1).describe("Calendar ID"),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async ({ calendarId }) => {
      const data = await apiRequest<{ calendar: GHLCalendar }>(
        `/calendars/${calendarId}`
      );
      return {
        content: [{ type: "text" as const, text: formatTextResponse(data.calendar) }],
      };
    }
  );

  // Get Calendar Events / Appointments
  server.registerTool(
    "ghl_get_appointments",
    {
      title: "Get GoHighLevel Appointments",
      description: `Get appointments/events for a calendar within a date range.

Args:
  - calendarId (string): Calendar ID
  - startDate (string): Start date in ISO 8601 format (e.g. "2024-01-01T00:00:00Z")
  - endDate (string): End date in ISO 8601 format
  - locationId (string, optional): Location ID
  - contactId (string, optional): Filter by contact ID
  - status (string, optional): Filter by status (e.g. "confirmed", "cancelled", "showed", "noshow")

Returns: List of appointments with details.`,
      inputSchema: {
        calendarId: z.string().min(1).describe("Calendar ID"),
        startDate: z.string().min(1).describe("Start date (ISO 8601)"),
        endDate: z.string().min(1).describe("End date (ISO 8601)"),
        locationId: z.string().optional().describe("Location ID"),
        contactId: z.string().optional().describe("Filter by contact"),
        status: z.string().optional().describe("Filter by status"),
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
        calendarId: params.calendarId,
        startDate: params.startDate,
        endDate: params.endDate,
      };

      if (params.contactId) queryParams.contactId = params.contactId;
      if (params.status) queryParams.status = params.status;

      const data = await apiRequest<{ events: GHLCalendarEvent[] }>(
        "/calendars/events",
        { params: queryParams }
      );

      const result = (data.events || []).map((e) => ({
        id: e.id,
        calendarId: e.calendarId,
        contactId: e.contactId,
        title: e.title,
        status: e.status,
        appointmentStatus: e.appointmentStatus,
        startTime: e.startTime,
        endTime: e.endTime,
        assignedUserId: e.assignedUserId,
        notes: e.notes,
      }));

      const text = truncateIfNeeded(formatTextResponse(result), CHARACTER_LIMIT);
      return { content: [{ type: "text" as const, text }] };
    }
  );

  // Get Single Appointment
  server.registerTool(
    "ghl_get_appointment",
    {
      title: "Get GoHighLevel Appointment",
      description: `Get a single appointment/event by ID.

Args:
  - eventId (string): Appointment/event ID

Returns: Full appointment details.`,
      inputSchema: {
        eventId: z.string().min(1).describe("Event/appointment ID"),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async ({ eventId }) => {
      const data = await apiRequest<{ event: GHLCalendarEvent }>(
        `/calendars/events/appointments/${eventId}`
      );
      return {
        content: [{ type: "text" as const, text: formatTextResponse(data.event) }],
      };
    }
  );

  // Create Appointment
  server.registerTool(
    "ghl_create_appointment",
    {
      title: "Create GoHighLevel Appointment",
      description: `Create a new appointment/event in GoHighLevel.

Args:
  - calendarId (string): Calendar ID to create the appointment in
  - contactId (string): Contact ID for the appointment
  - startTime (string): Start time in ISO 8601 format
  - endTime (string): End time in ISO 8601 format
  - title (string, optional): Appointment title
  - status (string, optional): Status - "confirmed", "cancelled" (default: "confirmed")
  - assignedUserId (string, optional): User ID to assign
  - notes (string, optional): Appointment notes
  - locationId (string, optional): Location ID

Returns: The created appointment.`,
      inputSchema: {
        calendarId: z.string().min(1).describe("Calendar ID"),
        contactId: z.string().min(1).describe("Contact ID"),
        startTime: z.string().min(1).describe("Start time (ISO 8601)"),
        endTime: z.string().min(1).describe("End time (ISO 8601)"),
        title: z.string().optional().describe("Appointment title"),
        status: z.enum(["confirmed", "cancelled"]).default("confirmed").describe("Status"),
        assignedUserId: z.string().optional().describe("Assigned user ID"),
        notes: z.string().optional().describe("Notes"),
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
        calendarId: params.calendarId,
        locationId: locId,
        contactId: params.contactId,
        startTime: params.startTime,
        endTime: params.endTime,
        status: params.status,
      };

      if (params.title) body.title = params.title;
      if (params.assignedUserId) body.assignedUserId = params.assignedUserId;
      if (params.notes) body.notes = params.notes;

      const data = await apiRequest<Record<string, unknown>>(
        "/calendars/events/appointments",
        { method: "POST", body }
      );

      return {
        content: [
          {
            type: "text" as const,
            text: `Appointment created successfully.\n${formatTextResponse(data)}`,
          },
        ],
      };
    }
  );

  // Update Appointment
  server.registerTool(
    "ghl_update_appointment",
    {
      title: "Update GoHighLevel Appointment",
      description: `Update an existing appointment/event.

Args:
  - eventId (string): Appointment ID to update
  - startTime, endTime, title, status, assignedUserId, notes (all optional)

Returns: The updated appointment.`,
      inputSchema: {
        eventId: z.string().min(1).describe("Appointment ID"),
        startTime: z.string().optional().describe("New start time (ISO 8601)"),
        endTime: z.string().optional().describe("New end time (ISO 8601)"),
        title: z.string().optional().describe("New title"),
        status: z.enum(["confirmed", "cancelled"]).optional().describe("New status"),
        assignedUserId: z.string().optional().describe("New assigned user"),
        notes: z.string().optional().describe("New notes"),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (params) => {
      const { eventId, ...updateFields } = params;
      const body: Record<string, unknown> = {};

      for (const [key, value] of Object.entries(updateFields)) {
        if (value !== undefined) body[key] = value;
      }

      const data = await apiRequest<Record<string, unknown>>(
        `/calendars/events/appointments/${eventId}`,
        { method: "PUT", body }
      );

      return {
        content: [
          {
            type: "text" as const,
            text: `Appointment updated successfully.\n${formatTextResponse(data)}`,
          },
        ],
      };
    }
  );

  // Delete Appointment
  server.registerTool(
    "ghl_delete_appointment",
    {
      title: "Delete GoHighLevel Appointment",
      description: `Delete an appointment. This is irreversible.

Args:
  - eventId (string): Appointment ID to delete

Returns: Confirmation.`,
      inputSchema: {
        eventId: z.string().min(1).describe("Appointment ID to delete"),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async ({ eventId }) => {
      await apiRequest(`/calendars/events/appointments/${eventId}`, { method: "DELETE" });
      return {
        content: [
          { type: "text" as const, text: `Appointment ${eventId} deleted successfully.` },
        ],
      };
    }
  );
}
