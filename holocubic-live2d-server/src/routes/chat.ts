import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi'
import { chatHandler } from '../handlers/chat.ts'
import { chatRequestSchema } from '../models/chat.ts'

export const chatRoutes = new OpenAPIHono()

const chatRoute = createRoute({
  method: 'post',
  path: '/chat',
  operationId: 'chat',
  tags: ['Chat'],
  summary: '与指定 Agent 对话，返回 AI SDK UI message 流',
  request: {
    body: {
      required: true,
      content: { 'application/json': { schema: chatRequestSchema } },
    },
  },
  responses: {
    200: {
      headers: {
        'X-Chat-Session-Id': {
          description: '本轮使用的会话 ID，后续请求可通过 sessionId 复用。',
          schema: { type: 'string', format: 'uuid' },
        },
      },
      description:
        'AI SDK UI message SSE 流；enableTts 为 true 且角色配置 TTS 时追加 transient data-audio 和 data-audio-end 事件。',
      content: { 'text/event-stream': { schema: z.string() } },
    },
  },
})

chatRoutes.openAPIRegistry.registerPath(chatRoute)
chatRoutes.post(chatRoute.path, chatHandler)
