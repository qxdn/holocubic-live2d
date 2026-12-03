import type { ServiceContext } from '../context.ts'
import { AppError, ErrorCodes } from '../errors/index.ts'

export async function ensureChatSession(
  context: ServiceContext,
  {
    sessionId,
    resourceId,
    characterId,
  }: {
    sessionId: string
    resourceId: string
    characterId: string
  },
) {
  await context.transaction(async (transaction) => {
    const db = transaction.getExecutor()
    const { chatSessions } = transaction.getRepositories()
    const existing = await chatSessions.lock(db, sessionId)
    if (existing) {
      if (
        existing.resourceId !== resourceId ||
        existing.characterId !== characterId
      ) {
        throw new AppError(ErrorCodes.ILLEGAL_PARAM, '会话归属不一致')
      }
      return
    }
    const now = new Date()
    const inserted = await chatSessions.insert(db, {
      id: sessionId,
      resourceId,
      characterId,
      title: '',
      metadata: { characterId },
      createdAt: now,
      updatedAt: now,
    })
    if (!inserted) {
      throw new AppError(ErrorCodes.CHAT_SESSION_INSERT_FAILED)
    }
  })
}
