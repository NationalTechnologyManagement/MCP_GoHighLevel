import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { setToken, setLocationId, getToken, getLocationId } from "../services/api-client.js";

export function registerConfigTools(server: McpServer): void {
  server.registerTool(
    "ghl_configure",
    {
      title: "Configure GoHighLevel Connection",
      description: `Configure the GoHighLevel API connection with your API token and location ID.

Args:
  - apiToken (string): Your GHL Private Integration Token or OAuth access token
  - locationId (string, optional): Your GHL sub-account/location ID

This must be called before using any other GHL tools if GHL_API_TOKEN and GHL_LOCATION_ID environment variables are not set.`,
      inputSchema: {
        apiToken: z.string().min(1).describe("GHL API token (Private Integration Token or OAuth access token)"),
        locationId: z.string().optional().describe("GHL sub-account/location ID"),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ apiToken, locationId }) => {
      setToken(apiToken);
      if (locationId) {
        setLocationId(locationId);
      }
      return {
        content: [
          {
            type: "text" as const,
            text: `GoHighLevel connection configured successfully.${locationId ? ` Location ID: ${locationId}` : ""}`
          },
        ],
      };
    }
  );

  server.registerTool(
    "ghl_status",
    {
      title: "Check GoHighLevel Connection Status",
      description: `Check the current GoHighLevel API connection status. Shows whether a token and location ID are configured.`,
      inputSchema: {},
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async () => {
      const hasToken = !!getToken();
      const locId = getLocationId();
      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify({
              configured: hasToken,
              hasToken,
              locationId: locId || "(not set)",
            }, null, 2),
          },
        ],
      };
    }
  );
}
