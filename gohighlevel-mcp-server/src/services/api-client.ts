import { API_BASE_URL, API_VERSION } from "../constants.js";

let apiToken: string = process.env.GHL_API_TOKEN || "";
let locationId: string = process.env.GHL_LOCATION_ID || "";

export function getToken(): string {
  return apiToken;
}

export function getLocationId(): string {
  return locationId;
}

export function setToken(token: string): void {
  apiToken = token;
}

export function setLocationId(id: string): void {
  locationId = id;
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  params?: Record<string, string | number | boolean | undefined>;
  headers?: Record<string, string>;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const { method = "GET", body, params, headers: extraHeaders } = options;
  const token = getToken();

  if (!token) {
    throw new Error(
      "GHL API token not configured. Set GHL_API_TOKEN environment variable or use ghl_configure tool."
    );
  }

  // Build URL with query params
  const url = new URL(`${API_BASE_URL}${path}`);
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
  }

  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    Accept: "application/json",
    Version: API_VERSION,
    "User-Agent": "gohighlevel-mcp-server/1.1.0",
    ...extraHeaders,
  };

  const fetchOptions: RequestInit = {
    method,
    headers,
  };

  if (body && (method === "POST" || method === "PUT" || method === "PATCH" || method === "DELETE")) {
    fetchOptions.body = JSON.stringify(body);
  }

  const response = await fetch(url.toString(), fetchOptions);

  if (!response.ok) {
    let errorMessage: string;
    try {
      const errorBody = await response.json() as Record<string, unknown>;
      errorMessage = (errorBody.message as string) || (errorBody.error as string) || response.statusText;
    } catch {
      errorMessage = response.statusText;
    }
    throw new Error(
      `GHL API Error (${response.status}): ${errorMessage}. ` +
        `Endpoint: ${method} ${path}. ` +
        getErrorHint(response.status)
    );
  }

  // Handle 204 No Content
  if (response.status === 204) {
    return {} as T;
  }

  return (await response.json()) as T;
}

function getErrorHint(status: number): string {
  switch (status) {
    case 401:
      return "Check your API token. It may have expired (tokens last ~24 hours). Use ghl_configure to set a new token.";
    case 403:
      return "Insufficient permissions. Ensure your integration has the required scopes.";
    case 404:
      return "Resource not found. Verify the ID or path is correct.";
    case 422:
      return "Validation error. Check the request parameters.";
    case 429:
      return "Rate limit exceeded (100 req/10s or 200k/day). Wait and retry.";
    default:
      return "Check the GoHighLevel API documentation for more details.";
  }
}

export function formatTextResponse(data: unknown): string {
  return JSON.stringify(data, null, 2);
}

export function truncateIfNeeded(text: string, limit: number): string {
  if (text.length <= limit) return text;
  return (
    text.substring(0, limit) +
    "\n\n[Response truncated. Use pagination or filters to narrow results.]"
  );
}
