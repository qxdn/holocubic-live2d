import { randomUUID } from 'node:crypto'
import type { Handler } from 'hono'
import type { AgentTextMessage } from '../core/agent/engine.ts'
import { getAgentEngine } from '../core/agent/runtime.ts'
import { AppError, ErrorCodes } from '../core/errors/index.ts'
import { getCharacter } from '../core/character/registry.ts'
import { getCharacterModel } from '../core/services/character-model.ts'
import { getServiceContext } from '../middleware/request-context.ts'

/** Adapts Chat Completions messages to the existing Agent runtime. */
export const openAIChatCompletionsHandler: Handler = async (c) => {
  const body = await c.req.json<{
    model: string
    messages: AgentTextMessage[]
    stream?: boolean
  }>()
  const character = getCharacter(body.model)
  const serviceContext = getServiceContext(c)
  if (!(await getCharacterModel(serviceContext, character.renderModel))) {
    throw new AppError(ErrorCodes.LIVE2D_MODEL_NOT_FOUND)
  }

  const result = await getAgentEngine('mastra').generate({
    character,
    messages: body.messages,
    serviceContext,
  })
  const id = `chatcmpl-${randomUUID()}`
  const created = Math.floor(Date.now() / 1000)
  const content = result.text

  if (!body.stream) {
    return c.json({
      id,
      object: 'chat.completion' as const,
      created,
      model: body.model,
      choices: [
        {
          index: 0,
          message: {
            role: 'assistant',
            content,
          },
          finish_reason: 'stop',
        },
      ],
    })
  }

  const encoder = new TextEncoder()
  const chunk = (
    delta: Record<string, string>,
    finishReason: string | null = null,
  ) =>
    `data: ${JSON.stringify({
      id,
      object: 'chat.completion.chunk',
      created,
      model: body.model,
      choices: [{ index: 0, delta, finish_reason: finishReason }],
    })}\n\n`
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(chunk({ role: 'assistant' })))
      if (content) {
        controller.enqueue(encoder.encode(chunk({ content })))
      }
      controller.enqueue(encoder.encode(chunk({}, 'stop')))
      controller.enqueue(encoder.encode('data: [DONE]\n\n'))
      controller.close()
    },
  })
  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  })
}
