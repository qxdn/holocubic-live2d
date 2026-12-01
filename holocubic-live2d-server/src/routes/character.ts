import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi'
import { getCharacterHandler, listCharactersHandler } from '../handlers/character.ts'
import {
  characterDetailResponseSchema,
  characterListResponseSchema,
} from '../models/character.ts'

const characterRoutes = new OpenAPIHono()

const listCharactersRoute = createRoute({
  method: 'get',
  path: '/characters',
  operationId: 'listCharacters',
  tags: ['Character'],
  summary: '获取角色列表',
  responses: {
    200: {
      description: '统一业务响应，data 为角色列表。',
      content: { 'application/json': { schema: characterListResponseSchema } },
    },
  },
})

const getCharacterRoute = createRoute({
  method: 'get',
  path: '/characters/{id}',
  operationId: 'getCharacter',
  tags: ['Character'],
  summary: '按注册 ID 获取角色详情',
  request: { params: z.object({ id: z.string().min(1) }) },
  responses: {
    200: {
      description: '统一业务响应，data 为角色详情，未找到时为 null。',
      content: { 'application/json': { schema: characterDetailResponseSchema } },
    },
  },
})

characterRoutes.openapi(listCharactersRoute, listCharactersHandler)
characterRoutes.openapi(getCharacterRoute, getCharacterHandler)

export { characterRoutes }
