import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { isInitializeRequest } from "@modelcontextprotocol/sdk/types.js";
import { randomUUID } from "node:crypto";
import express, { Request, Response, NextFunction } from "express";

import { registerConfigTools } from "./tools/config.js";
import { registerContactTools } from "./tools/contacts.js";
import { registerConversationTools } from "./tools/conversations.js";
import { registerCalendarTools } from "./tools/calendars.js";
import { registerOpportunityTools } from "./tools/opportunities.js";
import { registerTaskNoteUserTools } from "./tools/tasks-notes-users.js";
import { registerSocialPlannerTools } from "./tools/social-planner.js";
import { registerEmailTools } from "./tools/email.js";
import { registerWorkflowTools } from "./tools/workflows.js";
import { registerFormSurveyTools } from "./tools/forms-surveys.js";
import { registerBusinessTools } from "./tools/businesses.js";
import { registerCustomFieldTools } from "./tools/custom-fields.js";
import { registerCustomValueTools } from "./tools/custom-values.js";
import { registerTagTools } from "./tools/tags.js";
import { registerFunnelTools } from "./tools/funnels.js";
import { registerMediaTools } from "./tools/media.js";
import { registerBlogTools } from "./tools/blogs.js";
import { registerDocumentTools } from "./tools/documents.js";
import { registerCustomObjectTools } from "./tools/custom-objects.js";

function createServer(): McpServer {
  const server = new McpServer({
    name: "gohighlevel-mcp-server",
    version: "1.0.0",
  });

  registerConfigTools(server);
  registerContactTools(server);
  registerConversationTools(server);
  registerCalendarTools(server);
  registerOpportunityTools(server);
  registerTaskNoteUserTools(server);
  registerSocialPlannerTools(server);
  registerEmailTools(server);
  registerWorkflowTools(server);
  registerFormSurveyTools(server);
  registerBusinessTools(server);
  registerCustomFieldTools(server);
  registerCustomValueTools(server);
  registerTagTools(server);
  registerFunnelTools(server);
  registerMediaTools(server);
  registerBlogTools(server);
  registerDocumentTools(server);
  registerCustomObjectTools(server);

  return server;
}

// ==================== TRANSPORT ====================

async function runStdio(): Promise<void> {
  const server = createServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("GoHighLevel MCP server running on stdio");
}

async function runHTTP(): Promise<void> {
  const app = express();
  // Accept any content-type as JSON — some MCP clients send text/plain or charset variants
  app.use(express.json({ type: "*/*" }));
  // Fallback: if body still unparsed on POST, try manual parse
  app.use((req: Request, _res: Response, next: NextFunction): void => {
    if (req.method === "POST" && !req.body) {
      let raw = "";
      req.on("data", (chunk: Buffer) => { raw += chunk.toString(); });
      req.on("end", () => {
        try { req.body = JSON.parse(raw); } catch { /* leave undefined */ }
        next();
      });
    } else {
      next();
    }
  });

  // Session storage for stateful connections
  const transports: Record<string, StreamableHTTPServerTransport> = {};

  // CORS — required for browser-based MCP clients (e.g. claude.ai)
  app.use((req: Request, res: Response, next: NextFunction): void => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, Mcp-Session-Id, Accept");
    res.setHeader("Access-Control-Expose-Headers", "Mcp-Session-Id");
    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get("/health", (_req, res) => {
    res.json({ status: "ok", server: "gohighlevel-mcp-server" });
  });

  // Auth middleware for /mcp routes
  const authToken = process.env.MCP_AUTH_TOKEN;
  const authMiddleware = (req: Request, res: Response, next: NextFunction): void => {
    if (!authToken) {
      next();
      return;
    }
    const header = req.headers.authorization;
    if (!header || header !== `Bearer ${authToken}`) {
      res.status(401).json({ error: "Unauthorized: invalid or missing Bearer token" });
      return;
    }
    next();
  };

  app.use("/mcp", authMiddleware);

  // Handle MCP POST requests
  app.post("/mcp", async (req, res) => {
    const sessionId = req.headers["mcp-session-id"] as string | undefined;

    // Route to existing session
    if (sessionId && transports[sessionId]) {
      try {
        await transports[sessionId].handleRequest(req, res, req.body);
      } catch (error) {
        console.error("Error handling request for session", sessionId, error);
        if (!res.headersSent) res.status(500).json({ error: "Internal server error" });
      }
      return;
    }

    // New session or stale session — must be an initialize request
    // Allow re-initialization even if client sends a stale session ID
    if (isInitializeRequest(req.body)) {
      const transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: () => randomUUID(),
        onsessioninitialized: (sid) => {
          transports[sid] = transport;
        },
        enableJsonResponse: true,
      });

      transport.onclose = () => {
        if (transport.sessionId) delete transports[transport.sessionId];
      };

      const server = createServer();
      await server.connect(transport);
      try {
        await transport.handleRequest(req, res, req.body);
      } catch (error) {
        console.error("Error handling initialize request:", error);
        if (!res.headersSent) res.status(500).json({ error: "Internal server error" });
      }
      return;
    }

    // Non-initialize request with missing/stale session ID
    console.error("POST /mcp rejected — not an initialize request. Body:", JSON.stringify(req.body)?.slice(0, 200));
    res.status(404).json({ error: "Session not found or expired. Please re-initialize." });
  });

  // Handle SSE streams (server-to-client notifications)
  app.get("/mcp", async (req, res) => {
    const sessionId = req.headers["mcp-session-id"] as string;
    if (sessionId && transports[sessionId]) {
      try {
        await transports[sessionId].handleRequest(req, res);
      } catch (error) {
        console.error("Error handling SSE request for session", sessionId, error);
        if (!res.headersSent) res.status(500).json({ error: "Internal server error" });
      }
      return;
    }
    res.status(404).json({ error: "Session not found or expired. Please re-initialize." });
  });

  // Handle session termination
  app.delete("/mcp", async (req, res) => {
    const sessionId = req.headers["mcp-session-id"] as string;
    if (sessionId && transports[sessionId]) {
      try {
        await transports[sessionId].handleRequest(req, res);
      } catch (error) {
        console.error("Error handling delete request for session", sessionId, error);
        if (!res.headersSent) res.status(500).json({ error: "Internal server error" });
      }
      return;
    }
    // Session already gone — return success (idempotent delete)
    res.status(200).json({ message: "Session not found or already terminated" });
  });

  const port = parseInt(process.env.PORT || "3000");
  app.listen(port, () => {
    console.error(`GoHighLevel MCP server running on http://localhost:${port}/mcp`);
  });
}

// Choose transport based on environment
const transport = process.env.TRANSPORT || "stdio";
if (transport === "http") {
  runHTTP().catch((error) => {
    console.error("Server error:", error);
    process.exit(1);
  });
} else {
  runStdio().catch((error) => {
    console.error("Server error:", error);
    process.exit(1);
  });
}
