export interface GHLContact {
  id: string;
  locationId: string;
  firstName?: string;
  lastName?: string;
  name?: string;
  email?: string;
  phone?: string;
  companyName?: string;
  tags?: string[];
  source?: string;
  dateAdded?: string;
  dateUpdated?: string;
  customFields?: Array<{ id: string; value: unknown }>;
  address1?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  website?: string;
  timezone?: string;
  dnd?: boolean;
  assignedTo?: string;
}

export interface GHLConversation {
  id: string;
  locationId: string;
  contactId: string;
  assignedTo?: string;
  lastMessageBody?: string;
  lastMessageDate?: string;
  lastMessageType?: string;
  lastMessageDirection?: string;
  type?: string;
  unreadCount?: number;
  dateAdded?: string;
  dateUpdated?: string;
}

export interface GHLMessage {
  id: string;
  conversationId: string;
  locationId: string;
  contactId: string;
  body?: string;
  type: string;
  direction: string;
  status?: string;
  dateAdded?: string;
  attachments?: string[];
}

export interface GHLCalendar {
  id: string;
  locationId: string;
  name: string;
  description?: string;
  slug?: string;
  widgetSlug?: string;
  calendarType?: string;
  widgetType?: string;
  isActive?: boolean;
  dateUpdated?: string;
}

export interface GHLCalendarEvent {
  id: string;
  calendarId: string;
  locationId: string;
  contactId?: string;
  title?: string;
  status?: string;
  startTime?: string;
  endTime?: string;
  appointmentStatus?: string;
  assignedUserId?: string;
  notes?: string;
  dateAdded?: string;
  dateUpdated?: string;
}

export interface GHLOpportunity {
  id: string;
  locationId: string;
  name: string;
  pipelineId: string;
  pipelineStageId: string;
  contactId: string;
  status: string;
  monetaryValue?: number;
  assignedTo?: string;
  source?: string;
  dateAdded?: string;
  dateUpdated?: string;
}

export interface GHLPipeline {
  id: string;
  locationId: string;
  name: string;
  stages: Array<{
    id: string;
    name: string;
    position: number;
  }>;
}

export interface GHLUser {
  id: string;
  name: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  type: string;
  role: string;
  locationIds?: string[];
  permissions?: Record<string, boolean>;
}

export interface GHLTask {
  id: string;
  title: string;
  body?: string;
  contactId: string;
  assignedTo?: string;
  dueDate?: string;
  completed?: boolean;
  dateAdded?: string;
}

export interface GHLNote {
  id: string;
  body: string;
  contactId: string;
  userId?: string;
  dateAdded?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  count: number;
  hasMore: boolean;
  nextOffset?: number;
}

export interface ApiErrorResponse {
  statusCode: number;
  message: string;
  error?: string;
}
