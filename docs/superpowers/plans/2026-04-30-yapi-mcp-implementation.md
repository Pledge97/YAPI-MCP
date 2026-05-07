# YApi MCP 服务器实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 构建一个 YApi MCP stdio 服务器，为 14 个 YApi API 提供 MCP tools，支持自动登录和 cookie 持久化

**Architecture:** 模块化设计，分为认证管理（auth.ts）、HTTP 客户端（client.ts）、类型定义（types.ts）、tool 定义（tools/*.ts）和服务器入口（index.ts）。采用被动 401 检查策略，自动重新登录并重试。

**Tech Stack:** TypeScript, Node.js, @modelcontextprotocol/sdk, Node.js fetch API

---

## 文件结构规划

**新建文件：**
- `package.json` - npm 包配置
- `tsconfig.json` - TypeScript 编译配置
- `src/types.ts` - TypeScript 类型定义
- `src/auth.ts` - 认证管理模块
- `src/client.ts` - HTTP 客户端
- `src/tools/user.ts` - 用户相关 tools
- `src/tools/group.ts` - 分组相关 tools
- `src/tools/project.ts` - 项目相关 tools
- `src/tools/interface.ts` - 接口相关 tools（10 个 tool）
- `src/index.ts` - MCP 服务器入口
- `README.md` - 使用说明

---

## Task 1: 初始化项目结构

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`

- [ ] **Step 1: 创建 package.json**

```json
{
  "name": "yapi-mcp",
  "version": "1.0.0",
  "description": "YApi MCP server for AI-assisted API documentation management",
  "type": "module",
  "bin": {
    "yapi-mcp": "./dist/index.js"
  },
  "files": [
    "dist"
  ],
  "scripts": {
    "build": "tsc",
    "dev": "tsc --watch",
    "prepublishOnly": "npm run build"
  },
  "dependencies": {
    "@modelcontextprotocol/sdk": "^1.12.0"
  },
  "devDependencies": {
    "typescript": "^5.8.3",
    "@types/node": "^22.15.3"
  },
  "engines": {
    "node": ">=18.0.0"
  }
}
```

- [ ] **Step 2: 创建 tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "Node16",
    "moduleResolution": "Node16",
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "declaration": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist"]
}
```

- [ ] **Step 3: 安装依赖**

```bash
cd e:/MCP/Yapi-MCP && npm install
```

Expected: `node_modules` 目录创建，`package-lock.json` 生成

- [ ] **Step 4: 创建 src 目录结构**

```bash
mkdir -p e:/MCP/Yapi-MCP/src/tools
```

---

## Task 2: 类型定义（types.ts）

**Files:**
- Create: `src/types.ts`

- [ ] **Step 1: 创建 src/types.ts**

```typescript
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
```

---

## Task 3: 认证管理模块（auth.ts）

**Files:**
- Create: `src/auth.ts`

- [ ] **Step 1: 创建 src/auth.ts**

```typescript
import { readFile, writeFile, mkdir } from "fs/promises";
import { join } from "path";
import { homedir } from "os";
import type { SessionData } from "./types.js";

const SESSION_DIR = join(homedir(), ".yapi-mcp");
const SESSION_FILE = join(SESSION_DIR, "session.json");

export async function loadCookie(): Promise<string | null> {
  try {
    const raw = await readFile(SESSION_FILE, "utf-8");
    const data: SessionData = JSON.parse(raw);
    return data.cookie ?? null;
  } catch {
    return null;
  }
}

export async function saveCookie(cookie: string): Promise<void> {
  await mkdir(SESSION_DIR, { recursive: true });
  const data: SessionData = { cookie };
  await writeFile(SESSION_FILE, JSON.stringify(data, null, 2), "utf-8");
}

export async function login(baseUrl: string, email: string, password: string): Promise<string> {
  const url = `${baseUrl}/api/user/login`;
  console.error(`[YApi] POST /api/user/login email=${email}`);

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });

  const setCookie = res.headers.get("set-cookie");
  if (!setCookie) {
    const body = await res.json() as { errmsg?: string };
    throw new Error(`Login failed: ${body.errmsg ?? "no cookie returned"}`);
  }

  const cookie = setCookie.split(";")[0];
  await saveCookie(cookie);
  console.error(`[YApi] Login successful, cookie saved`);
  return cookie;
}
```

---

## Task 4: HTTP 客户端（client.ts）

**Files:**
- Create: `src/client.ts`

- [ ] **Step 1: 创建 src/client.ts**

```typescript
import { loadCookie, login } from "./auth.js";
import type { YApiResponse } from "./types.js";

export class YApiClient {
  private baseUrl: string;
  private email: string;
  private password: string;
  private cookie: string | null = null;

  constructor(baseUrl: string, email: string, password: string) {
    this.baseUrl = baseUrl.replace(/\/$/, "");
    this.email = email;
    this.password = password;
  }

  async init(): Promise<void> {
    this.cookie = await loadCookie();
  }

  async request(
    method: string,
    path: string,
    params?: Record<string, unknown>,
    body?: unknown,
    isRetry = false
  ): Promise<unknown> {
    let url = `${this.baseUrl}${path}`;
    if (params && Object.keys(params).length > 0) {
      const qs = new URLSearchParams(
        Object.entries(params).map(([k, v]) => [k, String(v)])
      ).toString();
      url = `${url}?${qs}`;
    }

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (this.cookie) {
      headers["Cookie"] = this.cookie;
    }

    const logBody = body ? ` body=${JSON.stringify(body)}` : "";
    const logParams = params ? ` params=${JSON.stringify(params)}` : "";
    console.error(`[YApi] ${method} ${path}${logParams}${logBody}`);

    let res: Response;
    try {
      res = await fetch(url, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch (err) {
      console.error(`[YApi] FETCH ERROR ${(err as Error).message}`);
      throw err;
    }

    if (res.status === 401) {
      if (isRetry) {
        console.error(`[YApi] 401 after retry, authentication failed`);
        throw new Error("Authentication failed after retry");
      }
      console.error(`[YApi] 401 → re-login → retry`);
      this.cookie = await login(this.baseUrl, this.email, this.password);
      return this.request(method, path, params, body, true);
    }

    const json = await res.json() as YApiResponse;

    if (json.errcode !== 0) {
      console.error(`[YApi] ERROR ${json.errcode} ${json.errmsg}`);
      throw new Error(json.errmsg);
    }

    console.error(`[YApi] ${res.status} ${method} ${path}`);
    return json.data;
  }

  async get(path: string, params?: Record<string, unknown>): Promise<unknown> {
    return this.request("GET", path, params);
  }

  async post(path: string, body?: unknown): Promise<unknown> {
    return this.request("POST", path, undefined, body);
  }
}
```

---

## Task 5: 用户 Tools（tools/user.ts）

**Files:**
- Create: `src/tools/user.ts`

- [ ] **Step 1: 创建 src/tools/user.ts**

```typescript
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
```

---

## Task 6: 分组 Tools（tools/group.ts）

**Files:**
- Create: `src/tools/group.ts`

- [ ] **Step 1: 创建 src/tools/group.ts**

```typescript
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
```

---

## Task 7: 项目 Tools（tools/project.ts）

**Files:**
- Create: `src/tools/project.ts`

- [ ] **Step 1: 创建 src/tools/project.ts**

```typescript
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
```

---

## Task 8: 接口 Tools（tools/interface.ts）

**Files:**
- Create: `src/tools/interface.ts`

- [ ] **Step 1: 创建 src/tools/interface.ts（第一部分：查询类）**

```typescript
import type { ToolDefinition } from "../types.js";
import type { YApiClient } from "../client.js";

export const interfaceTools: ToolDefinition[] = [
  {
    name: "yapi_interface_list_menu",
    description: "获取项目接口信息，包含接口目录与目录内的所有接口，返回完整的目录树结构。",
    inputSchema: {
      type: "object",
      properties: {
        project_id: { type: "number", description: "项目 id" },
      },
      required: ["project_id"],
    },
    handler: async (client: YApiClient, args: Record<string, unknown>) => {
      return client.get("/api/interface/list_menu", { project_id: args.project_id });
    },
  },
  {
    name: "yapi_interface_list_cat",
    description: "分页查看指定目录下的接口列表。",
    inputSchema: {
      type: "object",
      properties: {
        catid: { type: "number", description: "接口目录 id" },
        page: { type: "number", description: "页码，默认 1" },
        limit: { type: "number", description: "每页数量，默认 20" },
      },
      required: ["catid"],
    },
    handler: async (client: YApiClient, args: Record<string, unknown>) => {
      return client.get("/api/interface/list_cat", {
        catid: args.catid,
        page: args.page ?? 1,
        limit: args.limit ?? 20,
      });
    },
  },
  {
    name: "yapi_interface_get",
    description: "查看指定接口的详细信息，包括请求参数、响应体、备注等。",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "number", description: "接口 id" },
      },
      required: ["id"],
    },
    handler: async (client: YApiClient, args: Record<string, unknown>) => {
      return client.get("/api/interface/get", { id: args.id });
    },
  },
```

- [ ] **Step 2: 继续添加写入类 tools（追加到同一文件）**

```typescript
  {
    name: "yapi_interface_add",
    description: "新增接口。需要提供接口方法、分类 id、标题、路径和项目 id。",
    inputSchema: {
      type: "object",
      properties: {
        method: { type: "string", description: "请求方法，如 GET、POST、PUT、DELETE" },
        catid: { type: "number", description: "接口分类 id" },
        title: { type: "string", description: "接口标题" },
        path: { type: "string", description: "接口路径，如 /api/user/list" },
        project_id: { type: "number", description: "项目 id" },
        status: { type: "string", description: "接口状态：undone（未完成）或 done（已完成），默认 undone" },
        desc: { type: "string", description: "接口备注（支持 HTML）" },
        markdown: { type: "string", description: "接口备注（Markdown 格式）" },
      },
      required: ["method", "catid", "title", "path", "project_id"],
    },
    handler: async (client: YApiClient, args: Record<string, unknown>) => {
      return client.post("/api/interface/add", args);
    },
  },
  {
    name: "yapi_interface_update",
    description: "编辑接口信息，包括请求参数、响应体、标题、路径等。需要提供接口 id。",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "number", description: "接口 id" },
        title: { type: "string", description: "接口标题" },
        path: { type: "string", description: "接口路径" },
        method: { type: "string", description: "请求方法" },
        catid: { type: "number", description: "接口分类 id" },
        status: { type: "string", description: "接口状态：undone 或 done" },
        desc: { type: "string", description: "接口备注（支持 HTML）" },
        markdown: { type: "string", description: "接口备注（Markdown 格式）" },
        req_query: {
          type: "array",
          description: "Query 参数列表",
          items: {
            type: "object",
            properties: {
              name: { type: "string" },
              required: { type: "string", enum: ["0", "1"] },
              example: { type: "string" },
              desc: { type: "string" },
            },
          },
        },
        req_headers: {
          type: "array",
          description: "请求头列表",
          items: {
            type: "object",
            properties: {
              name: { type: "string" },
              value: { type: "string" },
              example: { type: "string" },
              desc: { type: "string" },
            },
          },
        },
        req_body_type: { type: "string", description: "请求体类型：json、form、file、raw" },
        req_body_other: { type: "string", description: "请求体内容（JSON Schema 字符串）" },
        req_body_is_json_schema: { type: "boolean", description: "请求体是否为 JSON Schema" },
        res_body_type: { type: "string", description: "响应体类型：json、raw" },
        res_body: { type: "string", description: "响应体内容（JSON Schema 字符串）" },
        res_body_is_json_schema: { type: "boolean", description: "响应体是否为 JSON Schema" },
        tag: { type: "array", description: "标签列表", items: { type: "string" } },
        switch_notice: { type: "boolean", description: "是否开启消息通知" },
        api_opened: { type: "boolean", description: "是否开放接口" },
      },
      required: ["id"],
    },
    handler: async (client: YApiClient, args: Record<string, unknown>) => {
      return client.post("/api/interface/up", args);
    },
  },
  {
    name: "yapi_interface_delete",
    description: "删除指定接口。此操作不可恢复，请谨慎使用。",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "number", description: "接口 id" },
      },
      required: ["id"],
    },
    handler: async (client: YApiClient, args: Record<string, unknown>) => {
      return client.post("/api/interface/del", { id: args.id });
    },
  },
  {
    name: "yapi_cat_add",
    description: "在指定项目下新建接口分类（目录）。",
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string", description: "分类名称" },
        project_id: { type: "number", description: "项目 id" },
        desc: { type: "string", description: "分类描述" },
      },
      required: ["name", "project_id"],
    },
    handler: async (client: YApiClient, args: Record<string, unknown>) => {
      return client.post("/api/interface/add_cat", args);
    },
  },
  {
    name: "yapi_cat_delete",
    description: "删除指定接口分类。此操作会同时删除分类下的所有接口，不可恢复。",
    inputSchema: {
      type: "object",
      properties: {
        catid: { type: "number", description: "分类 id" },
      },
      required: ["catid"],
    },
    handler: async (client: YApiClient, args: Record<string, unknown>) => {
      return client.post("/api/interface/del_cat", { catid: args.catid });
    },
  },
];
```

---

## Task 9: MCP 服务器入口（index.ts）

**Files:**
- Create: `src/index.ts`

- [ ] **Step 1: 创建 src/index.ts**

```typescript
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
```

---

## Task 10: 构建与验证

**Files:**
- No new files

- [ ] **Step 1: 编译 TypeScript**

```bash
cd e:/MCP/Yapi-MCP && npm run build
```

Expected: `dist/` 目录生成，包含 `index.js`、`auth.js`、`client.js`、`types.js`、`tools/` 等文件，无编译错误

- [ ] **Step 2: 验证 dist/index.js 有 shebang**

```bash
head -1 e:/MCP/Yapi-MCP/dist/index.js
```

Expected: `#!/usr/bin/env node`

- [ ] **Step 3: 本地测试启动**

```bash
YAPI_BASE_URL=https://onepiece-doc.voiceads.cn YAPI_EMAIL=test@example.com YAPI_PASSWORD=testpass node e:/MCP/Yapi-MCP/dist/index.js
```

Expected: 进程启动并等待 stdin 输入（无报错退出）

---

## Task 11: README 文档

**Files:**
- Create: `README.md`

- [ ] **Step 1: 创建 README.md**

```markdown
# yapi-mcp

YApi MCP server — 通过 AI 助手管理 YApi 接口文档。

## 安装与配置

在 `.claude.json` 中添加：

```json
{
  "mcpServers": {
    "yapi": {
      "command": "npx",
      "args": ["-y", "yapi-mcp"],
      "env": {
        "YAPI_BASE_URL": "https://your-yapi-server.com",
        "YAPI_EMAIL": "your@email.com",
        "YAPI_PASSWORD": "yourpassword"
      }
    }
  }
}
```

## 登录凭证

首次调用时自动登录，cookie 保存到 `~/.yapi-mcp/session.json`。后续调用直接使用已保存的 cookie，cookie 失效时自动重新登录。

## 可用 Tools

| Tool | 说明 |
|------|------|
| `yapi_user_status` | 获取当前登录账号信息 |
| `yapi_group_list` | 查看所有项目分组 |
| `yapi_group_get` | 查看指定分组信息 |
| `yapi_project_get` | 获取指定项目信息 |
| `yapi_project_list` | 分页查看分组内项目 |
| `yapi_interface_list_menu` | 获取项目接口目录树 |
| `yapi_interface_list_cat` | 分页查看目录下接口列表 |
| `yapi_interface_get` | 查看指定接口详情 |
| `yapi_interface_add` | 新增接口 |
| `yapi_interface_update` | 编辑接口 |
| `yapi_interface_delete` | 删除接口 |
| `yapi_cat_add` | 新建接口分类 |
| `yapi_cat_delete` | 删除接口分类 |
| `yapi_user_login` | 手动登录（通常无需调用）|
```

---

## Task 12: 发布到 npm

**Files:**
- No new files

- [ ] **Step 1: 确认 npm 登录状态**

```bash
npm whoami
```

Expected: 显示你的 npm 用户名。若未登录，先运行 `npm login`

- [ ] **Step 2: 检查包名是否可用**

```bash
npm view yapi-mcp
```

Expected: 若返回 404 则包名可用；若已存在则需修改 `package.json` 中的 `name` 字段

- [ ] **Step 3: 发布**

```bash
cd e:/MCP/Yapi-MCP && npm publish
```

Expected: 发布成功，输出 `+ yapi-mcp@1.0.0`

- [ ] **Step 4: 验证可通过 npx 使用**

```bash
npx -y yapi-mcp --help
```

Expected: 进程启动（等待 stdin），说明包已正确发布

---

## 自我审查

**Spec 覆盖检查：**
- ✅ 14 个 YApi 接口 → Task 5-8 全部覆盖
- ✅ 自动登录机制 → Task 3 (auth.ts) + Task 4 (client.ts 401 重试)
- ✅ Cookie 持久化到 `~/.yapi-mcp/session.json` → Task 3
- ✅ 调试日志 console.error → Task 4
- ✅ 环境变量配置 → Task 9
- ✅ npm 发布 → Task 1 (package.json bin 字段) + Task 12
- ✅ shebang → Task 9 (index.ts 第一行)

**类型一致性检查：**
- `ToolDefinition.handler` 签名：`(client: YApiClient, args: Record<string, unknown>) => Promise<unknown>` — Task 2 定义，Task 5-8 全部遵循 ✅
- `YApiClient.get/post` 返回 `Promise<unknown>` — Task 4 定义，Task 5-8 直接 return ✅
- `loadCookie/saveCookie/login` 函数签名 — Task 3 定义，Task 4 调用一致 ✅
