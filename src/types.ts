export interface YApiResponse<T = unknown> {
  errcode: number;
  errmsg: string;
  data?: T;
}

export interface SessionData {
  cookie: string;
}

export interface YApiConfig {
  baseUrl: string;
  email: string;
  password: string;
}

export interface ToolDefinition {
  name: string;
  description: string;
  inputSchema: {
    type: "object";
    properties: Record<string, unknown>;
    required?: string[];
  };
  handler: (client: import("./client.js").YApiClient, args: Record<string, unknown>) => Promise<unknown>;
}
