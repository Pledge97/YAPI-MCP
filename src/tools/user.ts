import type { ToolDefinition } from "../types.js";
import type { YApiClient } from "../client.js";

export const userTools: ToolDefinition[] = [
  {
    name: "yapi_user_login",
    description: "手动登录 YApi 账号。通常不需要手动调用，系统会在需要时自动登录。",
    inputSchema: {
      type: "object",
      properties: {
        email: { type: "string", description: "登录邮箱" },
        password: { type: "string", description: "登录密码" },
      },
      required: ["email", "password"],
    },
    handler: async (client: YApiClient, args: Record<string, unknown>) => {
      return client.post("/api/user/login", {
        email: args.email,
        password: args.password,
      });
    },
  },
  {
    name: "yapi_user_status",
    description: "获取当前登录账号的信息，包括用户名、邮箱、角色等。",
    inputSchema: {
      type: "object",
      properties: {},
    },
    handler: async (client: YApiClient) => {
      return client.get("/api/user/status");
    },
  },
];
