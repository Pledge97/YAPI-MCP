import type { ToolDefinition } from "../types.js";
import type { YApiClient } from "../client.js";

export const groupTools: ToolDefinition[] = [
  {
    name: "yapi_group_list",
    description: "查看所有项目的分组列表，返回分组 id、名称等信息。",
    inputSchema: {
      type: "object",
      properties: {},
    },
    handler: async (client: YApiClient) => {
      return client.get("/api/group/list");
    },
  },
  {
    name: "yapi_group_get",
    description: "查看指定项目分组的基本信息，需要提供分组 id。",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "number", description: "分组 id" },
      },
      required: ["id"],
    },
    handler: async (client: YApiClient, args: Record<string, unknown>) => {
      return client.get("/api/group/get", { id: args.id });
    },
  },
];
