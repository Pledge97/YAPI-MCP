import type { ToolDefinition } from '../types.js'
import type { YApiClient } from '../client.js'

export const interfaceTools: ToolDefinition[] = [
  {
    name: 'yapi_interface_list_menu',
    description: '获取项目接口信息，包含接口目录与目录内的所有接口，返回完整的目录树结构。',
    inputSchema: {
      type: 'object',
      properties: {
        project_id: { type: 'number', description: '项目 id' }
      },
      required: ['project_id']
    },
    handler: async (client: YApiClient, args: Record<string, unknown>) => {
      return client.get('/api/interface/list_menu', { project_id: args.project_id })
    }
  },
  {
    name: 'yapi_interface_list_cat',
    description: '分页查看指定目录下的接口列表。',
    inputSchema: {
      type: 'object',
      properties: {
        catid: { type: 'number', description: '接口目录 id' },
        page: { type: 'number', description: '页码，默认 1' },
        limit: { type: 'number', description: '每页数量，默认 20' }
      },
      required: ['catid']
    },
    handler: async (client: YApiClient, args: Record<string, unknown>) => {
      return client.get('/api/interface/list_cat', {
        catid: args.catid,
        page: args.page ?? 1,
        limit: args.limit ?? 20
      })
    }
  },
  {
    name: 'yapi_interface_get',
    description: '查看指定接口的详细信息，包括请求参数、响应体、备注等。',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'number', description: '接口 id' }
      },
      required: ['id']
    },
    handler: async (client: YApiClient, args: Record<string, unknown>) => {
      return client.get('/api/interface/get', { id: args.id })
    }
  },
  {
    name: 'yapi_interface_add',
    description: '新增接口。需要提供接口方法、分类 id、标题、路径和项目 id。',
    inputSchema: {
      type: 'object',
      properties: {
        method: { type: 'string', description: '请求方法，如 GET、POST、PUT、DELETE' },
        catid: { type: 'number', description: '接口分类 id' },
        title: { type: 'string', description: '接口标题' },
        path: { type: 'string', description: '接口路径，如 /api/user/list' },
        project_id: { type: 'number', description: '项目 id' },
        status: { type: 'string', description: '接口状态：undone（未完成）或 done（已完成），默认 undone' },
        desc: { type: 'string', description: '接口备注（支持 HTML）' },
        markdown: { type: 'string', description: '接口备注（Markdown 格式）' }
      },
      required: ['method', 'catid', 'title', 'path', 'project_id']
    },
    handler: async (client: YApiClient, args: Record<string, unknown>) => {
      return client.post('/api/interface/add', args)
    }
  },
  {
    name: 'yapi_interface_update',
    description: '编辑接口信息，包括请求参数、响应体、标题、路径等。需要提供接口 id。',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'number', description: '接口 id' },
        title: { type: 'string', description: '接口标题' },
        path: { type: 'string', description: '接口路径' },
        method: { type: 'string', description: '请求方法' },
        catid: { type: 'number', description: '接口分类 id' },
        status: { type: 'string', description: '接口状态：undone 或 done' },
        desc: { type: 'string', description: '接口备注（支持 HTML）' },
        markdown: { type: 'string', description: '接口备注（Markdown 格式）' },
        req_query: {
          type: 'array',
          description: 'Query 参数列表',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string', description: '参数名称' },
              required: { type: 'string', enum: ['0', '1'], description: '是否必填：0-非必填，1-必填' },
              example: { type: 'string', description: '示例值' },
              desc: { type: 'string', description: '参数描述' }
            }
          }
        },
        req_headers: {
          type: 'array',
          description: '请求头列表',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string', description: '请求头名称，如 Content-Type、Authorization' },
              value: { type: 'string', description: '请求头的值，如 application/json' },
              example: { type: 'string', description: '示例值' },
              desc: { type: 'string', description: '请求头描述' }
            }
          }
        },
        req_body_type: { type: 'string', description: '请求体类型：json、form、file、raw' },
        req_body_other: {
          type: 'string',
          description:
            '请求体内容（JSON Schema 字符串），示例："{\\"type\\":\\"object\\",\\"properties\\":{\\"field_1\\":{\\"type\\":\\"string\\",\\"description\\":\\"字段1\\"},\\"field_2\\":{\\"type\\":\\"number\\",\\"description\\":\\"字段2\\"},\\"field_3\\":{\\"type\\":\\"boolean\\",\\"description\\":\\"字段3\\"},\\"field_4\\":{\\"type\\":\\"integer\\",\\"description\\":\\"字段4\\"},\\"field_5\\":{\\"type\\":\\"array\\",\\"items\\":{\\"type\\":\\"string\\",\\"description\\":\\"元素\\"},\\"description\\":\\"字段5\\"}},\\"required\\":[\\"field_1\\",\\"field_2\\"]}"'
        },
        req_body_is_json_schema: { type: 'boolean', description: '请求体是否为 JSON Schema' },
        res_body_type: { type: 'string', description: '响应体类型：json、raw' },
        res_body: {
          type: 'string',
          description:
            '响应体内容（JSON Schema 字符串），示例："{\\"$schema\\":\\"http://json-schema.org/draft-04/schema#\\",\\"type\\":\\"object\\",\\"properties\\":{\\"code\\":{\\"type\\":\\"number\\"},\\"msg\\":{\\"type\\":\\"string\\"},\\"data\\":{\\"type\\":\\"object\\",\\"properties\\":{\\"records\\":{\\"type\\":\\"array\\",\\"items\\":{\\"type\\":\\"object\\",\\"properties\\":{\\"product\\":{\\"type\\":\\"string\\"},\\"projectSource\\":{\\"type\\":\\"number\\"},\\"operation\\":{\\"type\\":\\"array\\",\\"items\\":{\\"type\\":\\"number\\"}},\\"topFlag\\":{\\"type\\":\\"boolean\\"}},\\"required\\":[\\"product\\",\\"projectSource\\",\\"operation\\",\\"topFlag\\"]}},\\"total\\":{\\"type\\":\\"number\\"},\\"size\\":{\\"type\\":\\"number\\"},\\"current\\":{\\"type\\":\\"number\\"},\\"pages\\":{\\"type\\":\\"number\\"}}}}}"'
        },
        res_body_is_json_schema: { type: 'boolean', description: '响应体是否为 JSON Schema' },
        tag: { type: 'array', description: '标签列表', items: { type: 'string' } },
        switch_notice: { type: 'boolean', description: '是否开启消息通知' },
        api_opened: { type: 'boolean', description: '是否开放接口' }
      },
      required: ['id']
    },
    handler: async (client: YApiClient, args: Record<string, unknown>) => {
      return client.post('/api/interface/up', args)
    }
  },
  {
    name: 'yapi_interface_delete',
    description: '删除指定接口。此操作不可恢复，请谨慎使用。',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'number', description: '接口 id' }
      },
      required: ['id']
    },
    handler: async (client: YApiClient, args: Record<string, unknown>) => {
      return client.post('/api/interface/del', { id: args.id })
    }
  },
  {
    name: 'yapi_cat_add',
    description: '在指定项目下新建接口分类（目录）。',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: '分类名称' },
        project_id: { type: 'number', description: '项目 id' },
        desc: { type: 'string', description: '分类描述' }
      },
      required: ['name', 'project_id']
    },
    handler: async (client: YApiClient, args: Record<string, unknown>) => {
      return client.post('/api/interface/add_cat', args)
    }
  },
  {
    name: 'yapi_cat_delete',
    description: '删除指定接口分类。此操作会同时删除分类下的所有接口，不可恢复。',
    inputSchema: {
      type: 'object',
      properties: {
        catid: { type: 'number', description: '分类 id' }
      },
      required: ['catid']
    },
    handler: async (client: YApiClient, args: Record<string, unknown>) => {
      return client.post('/api/interface/del_cat', { catid: args.catid })
    }
  }
]
