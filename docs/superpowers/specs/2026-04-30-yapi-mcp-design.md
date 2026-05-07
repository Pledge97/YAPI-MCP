# YApi MCP 服务器设计文档

## 概述

YApi MCP 是一个基于 Model Context Protocol (MCP) 的 stdio 服务器，用于将 YApi 接口文档管理能力集成到 AI 助手中。后端开发者可以通过 AI 上传接口文档，前端开发者可以查询和对接接口。

## 目标

- 为 14 个 YApi API 接口提供对应的 MCP tools
- 实现自动登录机制：首次调用或 cookie 失效时自动登录
- 持久化登录凭证到用户本地，避免重复登录
- 发布为 npm 包，用户通过 `npx` 直接使用

## 技术栈

- **语言**: TypeScript
- **运行时**: Node.js
- **MCP SDK**: `@modelcontextprotocol/sdk`
- **HTTP 客户端**: Node.js 原生 `fetch`
- **发布方式**: npm 包

## 架构设计

### 项目结构

```
yapi-mcp/
├── src/
│   ├── index.ts           # MCP 服务器入口，注册所有 tools
│   ├── auth.ts            # 认证管理：cookie 持久化、登录逻辑
│   ├── client.ts          # HTTP 客户端：401 自动重试、统一错误处理
│   ├── types.ts           # TypeScript 类型定义
│   └── tools/
│       ├── user.ts        # 用户相关：登录、获取账号信息
│       ├── project.ts     # 项目相关：获取项目信息、列表查询
│       ├── interface.ts   # 接口相关：增删改查、分类管理
│       └── group.ts       # 分组相关：查看分组信息
├── package.json
├── tsconfig.json
└── README.md
```

### 模块职责

#### auth.ts - 认证管理

**职责：**
- Cookie 持久化到 `~/.yapi-mcp/session.json`
- 提供登录接口调用逻辑

**核心 API：**
```typescript
export async function loadCookie(): Promise<string | null>
export async function saveCookie(cookie: string): Promise<void>
export async function login(baseUrl: string, email: string, password: string): Promise<string>
```

**实现细节：**
- `loadCookie()`: 读取本地 session.json，文件不存在返回 null
- `saveCookie()`: 将 cookie 字符串写入 session.json
- `login()`: POST 到 `/api/user/login`，从响应 headers 提取 `set-cookie`，自动调用 `saveCookie()` 持久化

#### client.ts - HTTP 客户端

**职责：**
- 封装所有 YApi HTTP 请求
- 自动附加 cookie
- 401 错误时触发重新登录并重试
- 通过 `console.error` 打印每次请求详情和错误信息（stderr，不干扰 MCP stdio 通信）

**核心类：**
```typescript
class YApiClient {
  constructor(baseUrl: string, email: string, password: string)
  async request(method: string, path: string, params?: any, body?: any): Promise<any>
  async get(path: string, params?: any): Promise<any>
  async post(path: string, body?: any): Promise<any>
}
```

**401 自动重试流程：**
```
发起请求 → 收到 401 → 调用 auth.login() → 更新 cookie → 重试原请求（最多 1 次）
```

**调试日志（console.error 输出到 stderr）：**
- 每次请求前：`[YApi] METHOD /path params/body`
- 请求成功：`[YApi] 200 METHOD /path`
- 业务错误：`[YApi] ERROR errcode errmsg`
- 401 重试：`[YApi] 401 → re-login → retry`
- 网络异常：`[YApi] FETCH ERROR message`

> 注意：MCP stdio 服务器通过 stdout 与 AI 通信，调试日志必须输出到 stderr（`console.error`），否则会污染 MCP 协议数据。



#### tools/*.ts - Tool 定义

每个文件导出一组相关的 tool 定义，每个 tool 包含：
- `name`: tool 名称（如 `yapi_interface_get`）
- `description`: 中文描述，帮助 AI 理解用途
- `inputSchema`: JSON Schema，定义参数类型和必填项
- `handler`: 异步函数，接收 `(client, args)` 并返回结果

**14 个 tool 清单：**

| Tool 名称 | 文件 | YApi 接口 | 方法 | 说明 |
|-----------|------|-----------|------|------|
| `yapi_user_login` | user.ts | `/api/user/login` | POST | 登录账号 |
| `yapi_user_status` | user.ts | `/api/user/status` | GET | 获取账号信息 |
| `yapi_group_list` | group.ts | `/api/group/list` | GET | 查看所有项目分组 |
| `yapi_group_get` | group.ts | `/api/group/get` | GET | 查看指定分组信息 |
| `yapi_project_get` | project.ts | `/api/project/get` | GET | 获取指定项目基本信息 |
| `yapi_project_list` | project.ts | `/api/project/list` | GET | 分页查看分组内项目 |
| `yapi_interface_list_menu` | interface.ts | `/api/interface/list_menu` | GET | 获取项目接口目录树 |
| `yapi_interface_list_cat` | interface.ts | `/api/interface/list_cat` | GET | 分页查看目录下接口列表 |
| `yapi_interface_get` | interface.ts | `/api/interface/get` | GET | 查看指定接口详情 |
| `yapi_interface_add` | interface.ts | `/api/interface/add` | POST | 新增接口 |
| `yapi_interface_update` | interface.ts | `/api/interface/up` | POST | 编辑接口 |
| `yapi_interface_delete` | interface.ts | `/api/interface/del` | POST | 删除接口 |
| `yapi_cat_add` | interface.ts | `/api/interface/add_cat` | POST | 新建接口分类 |
| `yapi_cat_delete` | interface.ts | `/api/interface/del_cat` | POST | 删除分类 |

#### index.ts - 服务器入口

**职责：**
- 读取环境变量（`YAPI_BASE_URL`, `YAPI_EMAIL`, `YAPI_PASSWORD`）
- 创建 `YApiClient` 实例
- 加载本地 cookie
- 注册所有 14 个 tools
- 启动 stdio MCP Server

## 数据流

### 启动流程

```
启动 → 读取环境变量
     → 创建 YApiClient 实例
     → 加载本地 cookie (~/.yapi-mcp/session.json)
     → 注册所有 14 个 tools
     → 启动 stdio MCP Server
```

### Tool 调用流程

```
AI 调用 tool
  → index.ts 路由到对应 handler
  → handler 调用 client.get/post
  → client 附加 cookie 发起 HTTP 请求
  → 成功: 返回 JSON 结果给 AI
  → 401: auth.login() 重新登录 → 保存新 cookie → 重试请求 → 返回结果
  → 其他错误: 抛出错误信息给 AI
```

## 认证策略

**被动检查 + 401 自动重试：**

1. 服务器启动时尝试加载本地 cookie，不主动验证有效性
2. 每次请求直接使用 cookie
3. 收到 401 响应时触发重新登录
4. 登录成功后保存新 cookie 并重试原请求
5. 每个请求最多重试 1 次，避免无限循环

**优势：**
- 大多数情况下 cookie 有效，无额外验证请求
- 只在真正失效时才重新登录，效率最高
- 用户无感知，AI 调用体验流畅

## 配置与部署

### package.json 配置

```json
{
  "name": "yapi-mcp",
  "version": "1.0.0",
  "type": "module",
  "bin": {
    "yapi-mcp": "./dist/index.js"
  },
  "files": ["dist"],
  "scripts": {
    "build": "tsc",
    "prepublishOnly": "npm run build"
  },
  "dependencies": {
    "@modelcontextprotocol/sdk": "^1.0.0"
  },
  "devDependencies": {
    "typescript": "^5.0.0",
    "@types/node": "^20.0.0"
  }
}
```

### 入口文件 shebang

`src/index.ts` 第一行必须添加：
```typescript
#!/usr/bin/env node
```

### 用户配置示例

用户在 `.claude.json` 中配置：

```json
{
  "mcpServers": {
    "yapi": {
      "command": "npx",
      "args": ["-y", "yapi-mcp"],
      "env": {
        "YAPI_BASE_URL": "https://onepiece-doc.voiceads.cn",
        "YAPI_EMAIL": "your@email.com",
        "YAPI_PASSWORD": "yourpassword"
      }
    }
  }
}
```

### 发布流程

1. 开发完成后运行 `npm run build` 编译 TypeScript
2. 运行 `npm publish` 发布到 npm
3. 用户无需克隆代码，直接通过 `npx -y yapi-mcp` 使用

## 错误处理

### 网络错误
- 捕获并抛出原始错误信息
- 示例：`"Failed to fetch: ECONNREFUSED"`

### YApi 业务错误
- 检查响应 JSON 中的 `errcode` 字段
- `errcode !== 0` 时抛出 `errmsg`
- 示例：`"项目不存在"`

### 认证错误
- 401 触发自动重新登录
- 登录失败抛出：`"Login failed: invalid credentials"`
- 重试后仍 401 抛出：`"Authentication failed after retry"`

### 文件系统错误
- Cookie 文件读写失败时记录警告，不阻断服务启动
- 首次使用时 cookie 文件不存在属于正常情况

## 类型定义

### types.ts 核心类型

```typescript
// YApi 通用响应格式
export interface YApiResponse<T = any> {
  errcode: number;
  errmsg: string;
  data?: T;
}

// Cookie 持久化格式
export interface SessionData {
  cookie: string;
}

// 环境变量配置
export interface YApiConfig {
  baseUrl: string;
  email: string;
  password: string;
}
```

## 实现注意事项

### Cookie 提取
- 从响应 headers 的 `set-cookie` 字段提取
- 可能包含多个 cookie，需要正确拼接
- 格式示例：`"connect.sid=xxx; path=/; httponly"`

### 参数处理
- GET 请求：参数拼接到 URL query string
- POST 请求：参数放在 request body，`Content-Type: application/json`

### 路径拼接
- 确保 `baseUrl` 和 `path` 正确拼接，避免双斜杠或缺少斜杠
- 示例：`baseUrl="https://example.com"` + `path="/api/user/login"` → `"https://example.com/api/user/login"`

### 环境变量验证
- 启动时检查必需的环境变量是否存在
- 缺少时抛出清晰的错误信息：`"Missing required environment variable: YAPI_EMAIL"`

### 目录创建
- 首次保存 cookie 时，如果 `~/.yapi-mcp/` 目录不存在需要创建
- 使用 `fs.mkdir(path, { recursive: true })` 确保父目录存在

## 测试策略

### 手动测试清单
1. 首次启动（无 cookie）→ 调用任意 tool → 自动登录 → 返回结果
2. 二次启动（有 cookie）→ 调用 tool → 直接成功
3. Cookie 过期场景 → 手动删除 session.json → 调用 tool → 自动重新登录
4. 错误账号密码 → 修改环境变量 → 启动 → 调用 tool → 返回登录失败错误
5. 网络错误 → 断网 → 调用 tool → 返回网络错误

### 验证要点
- Cookie 正确保存到 `~/.yapi-mcp/session.json`
- 401 重试逻辑正确触发
- 所有 14 个 tool 都能正常调用
- 错误信息清晰易懂

## 未来扩展

### 多实例支持
如果需要支持多个 YApi 服务器，可以：
- 在环境变量中添加实例标识（如 `YAPI_INSTANCE_NAME`）
- Cookie 文件名包含实例标识：`~/.yapi-mcp/session-{instance}.json`
- Tool 名称添加前缀：`yapi_{instance}_interface_get`

### 日志记录
- 添加可选的调试日志（通过环境变量 `DEBUG=yapi-mcp` 启用）
- 记录每次 HTTP 请求、登录事件、401 重试等关键操作

### 缓存优化
- 对高频只读接口（如 `interface_get`）添加内存缓存
- 设置合理的 TTL，减少重复请求

## 总结

本设计采用模块化架构，将认证、HTTP 客户端、Tool 定义清晰分离。通过被动 401 检查策略，在保证用户体验的同时最大化效率。发布为 npm 包后，用户可以零配置（除环境变量外）直接使用，降低接入门槛。
