import { z } from '@hono/zod-openapi'
import { baseResponseSchema } from './response.ts'

const characterSummarySchema = z
  .object({
    id: z.string(),
    name: z.string(),
  })
  .openapi('CharacterSummary')

const characterDetailSchema = characterSummarySchema
  .extend({
    model: z.object({
      type: z.enum(['live2d', 'frame2d']),
      modelId: z.string(),
    }),
    capabilities: z.object({
      asr: z.boolean(),
      tts: z.boolean(),
    }),
  })
  .openapi('CharacterDetail')

export const characterListResponseSchema = baseResponseSchema
  .extend({ data: z.array(characterSummarySchema) })
  .openapi('CharacterListResponse')

export const characterDetailResponseSchema = baseResponseSchema
  .extend({ data: z.union([characterDetailSchema, z.null()]) })
  .openapi('CharacterDetailResponse')
