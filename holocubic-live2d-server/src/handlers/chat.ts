import { randomUUID } from 'node:crypto'
import { createUIMessageStreamResponse, validateUIMessages } from 'ai'
import { getCharacterModel } from '../core/services/character-model.ts'
import { ensureChatSession } from '../core/services/chat-session.ts'
import { AppError, ErrorCodes } from '../core/errors/index.ts'
import { logger } from '../core/logger/index.ts'
import { getAgentEngine } from '../core/agent/runtime.ts'
import { getCharacter } from '../core/character/registry.ts'
import type { Handler } from 'hono'
import { getServiceContext } from '../middleware/request-context.ts'
import { chatRequestSchema } from '../models/chat.ts'
import { ttsProviderFactory } from '../core/services/speech/index.ts'
import { addSpeechToStream } from '../core/services/speech/stream.ts'

/** 原有聊天事件流追加 TTS 音频事件，客户端不需要转发正文。 */
export const chatHandler: Handler = async (c) => {
  const body = chatRequestSchema.parse(await c.req.json())
  const serviceContext = getServiceContext(c)
  const { traceId } = serviceContext
  const character = getCharacter(body.characterId)
  const tts = body.enableTts ? character.speech?.tts : undefined
  if (body.enableTts && !tts) {
    throw new AppError(ErrorCodes.CHARACTER_TTS_NOT_CONFIGURED)
  }
  if (!['live2d', 'frame2d'].includes(character.renderModel.type)) {
    throw new AppError(ErrorCodes.ILLEGAL_PARAM, '暂不支持该角色模型类型')
  }
  if (!(await getCharacterModel(serviceContext, character.renderModel))) {
    throw new AppError(ErrorCodes.LIVE2D_MODEL_NOT_FOUND)
  }
  const messages = await validateUIMessages({
    messages: body.messages.map((message) =>
      message &&
      typeof message === 'object' &&
      'role' in message &&
      message.role === 'user' &&
      !('id' in message)
        ? { ...message, id: randomUUID() }
        : message,
    ),
  })
  const sessionId = body.sessionId ?? randomUUID()
  // Anonymous clients use a random session UUID as their conversation key.
  const resourceId = `anonymous:${sessionId}`
  await ensureChatSession(serviceContext, {
    sessionId,
    resourceId,
    characterId: character.id,
  })
  const stream = await getAgentEngine(character.runtime).stream(
    {
      character,
      messages,
      serviceContext,
      abortSignal: c.req.raw.signal,
      conversation: { sessionId, resourceId },
    },
    (error) => {
      if (error instanceof AppError) {
        logger.error(
          {
            traceId,
            code: error.code,
            err: error,
          },
          'Agent stream business error',
        )
        return error.message
      }

      logger.error({ traceId, err: error }, 'Agent stream unexpected error')
      return ErrorCodes.UNKNOWN_ERROR.desc
    },
  )
  return createUIMessageStreamResponse({
    headers: { 'X-Chat-Session-Id': sessionId },
    stream: tts
      ? addSpeechToStream(stream, {
          provider: ttsProviderFactory(tts.provider),
          voice: tts.voice,
          signal: c.req.raw.signal,
        })
      : stream,
  })
}
