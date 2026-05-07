import type { ToolDefinition } from "../types.js";
import type { YApiClient } from "../client.js";

export const utilsTools: ToolDefinition[] = [
  {
    name: "yapi_parse_url",
    description: "解析 YApi URL，提取分组 id、项目 id、接口分类 id、接口 id。支持格式：/group/42、/project/77/interface/api、/project/77/interface/api/cat_101、/project/77/interface/api/85",
    inputSchema: {
      type: "object",
      properties: {
        url: { type: "string", description: "YApi URL，如 https://yapi.example.com/project/77/interface/api/85" },
      },
      required: ["url"],
    },
    handler: async (_client: YApiClient, args: Record<string, unknown>) => {
      const urlStr = args.url as string;

      try {
        const url = new URL(urlStr);
        const path = url.pathname;

        const result: Record<string, number> = {};

        // 匹配 /group/42
        const groupMatch = path.match(/\/group\/(\d+)/);
        if (groupMatch) {
          result.group_id = parseInt(groupMatch[1], 10);
        }

        // 匹配 /project/77
        const projectMatch = path.match(/\/project\/(\d+)/);
        if (projectMatch) {
          result.project_id = parseInt(projectMatch[1], 10);
        }

        // 匹配 /project/77/interface/api/cat_101
        const catMatch = path.match(/\/project\/\d+\/interface\/api\/cat_(\d+)/);
        if (catMatch) {
          result.cat_id = parseInt(catMatch[1], 10);
        }

        // 匹配 /project/77/interface/api/85 (接口 id，不是 cat_)
        const interfaceMatch = path.match(/\/project\/\d+\/interface\/api\/(\d+)$/);
        if (interfaceMatch && !catMatch) {
          result.interface_id = parseInt(interfaceMatch[1], 10);
        }

        if (Object.keys(result).length === 0) {
          throw new Error(`无法从 URL 中提取 ID: ${urlStr}`);
        }

        return result;
      } catch (err) {
        if (err instanceof TypeError) {
          throw new Error(`无效的 URL 格式: ${urlStr}`);
        }
        throw err;
      }
    },
  },
];
