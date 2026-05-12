# yapi-mcp

YApi MCP server — 通过 AI 助手管理 YApi 接口文档。

## 安装与配置

在 `.claude.json` 中添加：

````json
{
  "mcpServers": {
    "yapi": {
      "command": "npx",
      "args": ["-y", "@pledge__/yapi-mcp"],
      "env": {
        "YAPI_BASE_URL": "https://your-yapi-server.com",
        "YAPI_EMAIL": "your@email.com",
        "YAPI_PASSWORD": "yourpassword"
      }
    }
  }
}
````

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
| `yapi_cat_delete` | 删除接口分类 |
| `yapi_parse_url` | 解析 YApi URL，提取分组/项目/分类/接口 ID |
| `yapi_user_login` | 手动登录（通常无需调用）|

## 调试

MCP 服务器将请求日志输出到 stderr，不影响 MCP 协议通信。日志格式：

````
[YApi] GET /api/interface/get params={"id":123}
[YApi] 200 GET /api/interface/get
[YApi] 401 → re-login → retry
````
