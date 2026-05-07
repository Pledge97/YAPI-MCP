import type { ToolDefinition } from "../types.js";
import type { YApiClient } from "../client.js";

export const projectTools: ToolDefinition[] = [
  {
    name: "yapi_project_get",
    description: "获取指定项目的基本信息，包括项目名称、描述、基础路径等。",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "number", description: "项目 id" },
      },
      required: ["id"],
    },
    handler: async (client: YApiClient, args: Record<string, unknown>) => {
      return client.get("/api/project/get", { id: args.id });
    },
  },
  {
    name: "yapi_project_list",
    description: "分页查看指定项目分组内包含的项目列表。",
    inputSchema: {
      type: "object",
      properties: {
        group_id: { type: "number", description: "分组 id" },
        page: { type: "number", description: "页码，默认 1" },
        limit: { type: "number", description: "每页数量，默认 10" },
      },
      required: ["group_id"],
    },
    handler: async (client: YApiClient, args: Record<string, unknown>) => {
      return client.get("/api/project/list", {
        group_id: args.group_id,
        page: args.page ?? 1,
        limit: args.limit ?? 10,
      });
    },
  },
];
