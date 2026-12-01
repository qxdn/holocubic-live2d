import { OpenAPIHono } from '@hono/zod-openapi'
import type { Env } from 'hono'
import { chatRoutes } from './chat.ts'
import { characterRoutes } from './character.ts'
import { live2dRoutes } from './live2d.ts'
import { speechRoutes } from './speech.ts'
import { openAIRoutes } from './openai.ts'

/** 统一在 /api 下注册各模块路由。 */
export function registerRoutes<E extends Env>(app: OpenAPIHono<E>): void {
  const api = new OpenAPIHono()
  api.route('/', chatRoutes)
  api.route('/', characterRoutes)
  api.route('/', live2dRoutes)
  api.route('/', speechRoutes)
  api.route('/v1', openAIRoutes)
  app.route('/api', api)
}
