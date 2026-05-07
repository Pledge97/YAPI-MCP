#!/usr/bin/env node
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { YApiClient } from "./client.js";
import { userTools } from "./tools/user.js";
import { groupTools } from "./tools/group.js";
import { projectTools } from "./tools/project.js";
import { interfaceTools } from "./tools/interface.js";
import { utilsTools } from "./tools/utils.js";
import type { ToolDefinition } from "./types.js";

const baseUrl = process.env.YAPI_BASE_URL;
const email = process.env.YAPI_EMAIL;
const password = process.env.YAPI_PASSWORD;

if (!baseUrl) throw new Error("Missing required environment variable: YAPI_BASE_URL");
if (!email) throw new Error("Missing required environment variable: YAPI_EMAIL");
if (!password) throw new Error("Missing required environment variable: YAPI_PASSWORD");

const client = new YApiClient(baseUrl, email, password);
await client.init();

const allTools: ToolDefinition[] = [
  ...userTools,
  ...groupTools,
  ...projectTools,
  ...interfaceTools,
  ...utilsTools,
];

const toolMap = new Map<string, ToolDefinition>(
  allTools.map((t) => [t.name, t])
);

const server = new Server(
  { name: "yapi-mcp", version: "1.0.0" },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: allTools.map(({ name, description, inputSchema }) => ({
    name,
    description,
    inputSchema,
  })),
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const tool = toolMap.get(request.params.name);
  if (!tool) {
    throw new Error(`Unknown tool: ${request.params.name}`);
  }

  const args = (request.params.arguments ?? {}) as Record<string, unknown>;

  try {
    const result = await tool.handler(client, args);
    return {
      content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
    };
  } catch (err) {
    return {
      content: [{ type: "text", text: `Error: ${(err as Error).message}` }],
      isError: true,
    };
  }
});

const transport = new StdioServerTransport();
await server.connect(transport);
