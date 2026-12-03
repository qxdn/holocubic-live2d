import { MemoryStorage } from '@mastra/core/storage'
import type { MastraDBMessage, StorageThreadType } from '@mastra/core/memory'
import type { Database } from '../db/index.ts'
import type { ChatMessageWindow } from '../db/repositories/chat.ts'
import { AppError, ErrorCodes } from '../errors/index.ts'
import type {
  ChatMessageRecord,
  ChatSessionRecord,
} from '../db/repositories/records.ts'

function toThread(row: ChatSessionRecord): StorageThreadType {
  const { id, resourceId, title, metadata, createdAt, updatedAt } = row
  return {
    id,
    resourceId,
    title,
    metadata,
    createdAt,
    updatedAt,
  }
}

function toMessage(
  row: ChatMessageRecord,
  resourceId: string,
): MastraDBMessage {
  const { id, role, content, createdAt, sessionId } = row
  return {
    id,
    role,
    content: content as MastraDBMessage['content'],
    createdAt,
    threadId: sessionId,
    resourceId,
  }
}

function attachMessageOwners(
  rows: ChatMessageRecord[],
  owners: Map<string, string>,
) {
  return rows.flatMap((row) => {
    const resourceId = owners.get(row.sessionId)
    return resourceId === undefined ? [] : [toMessage(row, resourceId)]
  })
}

function paginate<T>(rows: T[], page: number, perPage: number | false) {
  const offset = perPage === false ? 0 : page * perPage
  const result = perPage === false ? rows : rows.slice(offset, offset + perPage)
  return {
    result,
    total: rows.length,
    page,
    perPage,
    hasMore: offset + result.length < rows.length,
  }
}

/** 将 Mastra 的会话与消息读写映射到应用的 SQLite 仓库。 */
export class SqliteMemoryStorage extends MemoryStorage {
  override readonly supportsPartialThreadUpdate = true

  constructor(private readonly database: Database) {
    super()
  }

  private get repositories() {
    return this.database.getRepositories()
  }

  override async getThreadById({
    threadId,
    resourceId,
  }: Parameters<MemoryStorage['getThreadById']>[0]) {
    const db = this.database.getExecutor()
    const sessions = this.repositories.chatSessions
    const row = await (resourceId === undefined
      ? sessions.queryById(db, threadId)
      : sessions.queryByIdAndResourceId(db, threadId, resourceId))
    return row ? toThread(row) : null
  }

  override async saveThread({
    thread,
  }: Parameters<MemoryStorage['saveThread']>[0]) {
    return this.database.transaction(async (database) => {
      const db = database.getExecutor()
      const sessions = this.repositories.chatSessions
      const existing = await sessions.lock(db, thread.id)
      if (existing) {
        const record = {
          ...existing,
          resourceId: thread.resourceId,
          title: thread.title ?? existing.title,
          metadata: thread.metadata ?? existing.metadata,
          updatedAt: thread.updatedAt,
        }
        if (!(await sessions.update(db, record))) {
          throw new AppError(ErrorCodes.CHAT_SESSION_UPDATE_FAILED)
        }
        return toThread(record)
      }

      const characterId = thread.metadata?.characterId
      if (typeof characterId !== 'string') {
        throw new AppError(ErrorCodes.ILLEGAL_PARAM, '会话缺少 characterId')
      }
      const record: ChatSessionRecord = {
        id: thread.id,
        title: thread.title ?? '',
        metadata: thread.metadata ?? {},
        resourceId: thread.resourceId,
        characterId,
        createdAt: thread.createdAt,
        updatedAt: thread.updatedAt,
      }
      if (!(await sessions.insert(db, record))) {
        throw new AppError(ErrorCodes.CHAT_SESSION_INSERT_FAILED)
      }
      return toThread(record)
    })
  }

  override async updateThread({
    id,
    title,
    metadata,
  }: Parameters<MemoryStorage['updateThread']>[0]) {
    return this.database.transaction(async (database) => {
      const db = database.getExecutor()
      const sessions = this.repositories.chatSessions
      const existing = await sessions.lock(db, id)
      if (!existing) {
        throw new AppError(ErrorCodes.CHAT_SESSION_NOT_FOUND)
      }
      const affected = await sessions.update(db, {
        id,
        title,
        metadata:
          metadata === undefined
            ? undefined
            : { ...existing.metadata, ...metadata },
      })
      if (!affected) {
        throw new AppError(ErrorCodes.CHAT_SESSION_UPDATE_FAILED)
      }
      const updated = await sessions.queryById(db, id)
      if (!updated) {
        throw new AppError(ErrorCodes.CHAT_SESSION_UPDATE_FAILED)
      }
      return toThread(updated)
    })
  }

  override async deleteThread({
    threadId,
  }: Parameters<MemoryStorage['deleteThread']>[0]) {
    await this.database.transaction(async (database) => {
      const db = database.getExecutor()
      const { chatSessions, chatMessages } = database.getRepositories()
      const thread = await chatSessions.lock(db, threadId)
      await chatMessages.deleteBySession(db, threadId)
      if (!(await chatSessions.delete(db, threadId)) && thread) {
        throw new AppError(ErrorCodes.CHAT_SESSION_DELETE_FAILED)
      }
    })
  }

  /** 消息通过 sessionId 关联会话，迁移资源归属只需更新会话记录。 */
  override async updateThreadResourceId({
    threadId,
    resourceId,
  }: Parameters<MemoryStorage['updateThreadResourceId']>[0]) {
    return this.database.transaction(async (database) => {
      const db = database.getExecutor()
      const { chatSessions } = database.getRepositories()
      const thread = await chatSessions.lock(db, threadId)
      if (!thread) {
        throw new AppError(ErrorCodes.CHAT_SESSION_NOT_FOUND)
      }
      if (thread.resourceId === resourceId) {
        return toThread(thread)
      }

      const updatedAt = new Date()
      if (
        !(await chatSessions.update(db, {
          id: threadId,
          resourceId,
          updatedAt,
        }))
      ) {
        throw new AppError(ErrorCodes.CHAT_SESSION_UPDATE_FAILED)
      }
      return toThread({ ...thread, resourceId, updatedAt })
    })
  }

  override async dangerouslyClearAll() {
    await this.database.transaction(async (database) => {
      const db = database.getExecutor()
      const sessions = await this.repositories.chatSessions.queryList(db)
      for (const { id } of sessions) {
        await this.repositories.chatMessages.deleteBySession(db, id)
        if (!(await this.repositories.chatSessions.delete(db, id))) {
          throw new AppError(ErrorCodes.CHAT_SESSION_DELETE_FAILED)
        }
      }
    })
  }

  override async listThreads({
    filter,
    page = 0,
    perPage = 100,
    orderBy,
  }: Parameters<MemoryStorage['listThreads']>[0]) {
    this.validatePaginationInput(page, perPage)
    const { field, direction } = this.parseOrderBy(orderBy)
    const rows = await this.repositories.chatSessions.queryList(
      this.database.getExecutor(),
    )
    const threads = rows
      .filter(
        (row) =>
          filter?.resourceId === undefined ||
          row.resourceId === filter.resourceId,
      )
      .filter((row) =>
        Object.entries(filter?.metadata ?? {}).every(
          ([key, value]) => row.metadata[key] === value,
        ),
      )
      .sort(
        (a, b) =>
          (a[field].getTime() - b[field].getTime() ||
            a.id.localeCompare(b.id)) * (direction === 'ASC' ? 1 : -1),
      )
    const { result, ...pagination } = paginate(threads, page, perPage)
    return { ...pagination, threads: result.map(toThread) }
  }

  override async listMessages({
    threadId,
    resourceId,
    page = 0,
    perPage = 40,
    orderBy,
    filter,
    include,
    includeTotal,
  }: Parameters<MemoryStorage['listMessages']>[0]) {
    this.validatePaginationInput(page, perPage)
    return this.database.transaction(async (database) => {
      const db = database.getExecutor()
      const { chatSessions, chatMessages } = database.getRepositories()
      const sessions = await chatSessions.batchQueryByIds(
        db,
        typeof threadId === 'string' ? [threadId] : threadId,
        resourceId,
      )
      const owners = new Map(sessions.map((row) => [row.id, row.resourceId]))
      const query = { sessionIds: [...owners.keys()], filter }
      const direction = orderBy?.direction === 'ASC' ? 'ASC' : 'DESC'
      const rows = await chatMessages.page(db, {
        ...query,
        direction,
        offset: perPage === false ? undefined : page * perPage,
        limit:
          perPage === false
            ? undefined
            : perPage + (includeTotal === false ? 1 : 0),
      })
      const total =
        perPage === false || includeTotal === false
          ? rows.length
          : await chatMessages.count(db, query)
      const messages = perPage === false ? rows : rows.slice(0, perPage)
      let result = messages
      if (include?.length && owners.size) {
        const anchors = await chatMessages.batchQueryByIds(
          db,
          include.map(({ id }) => id),
        )
        const anchorsById = new Map(anchors.map((row) => [row.id, row]))
        const selected = new Map(messages.map((row) => [row.id, row]))
        const windows: ChatMessageWindow[] = []
        for (const entry of include) {
          const anchor = anchorsById.get(entry.id)
          if (
            !anchor ||
            !owners.has(anchor.sessionId) ||
            (entry.threadId !== undefined &&
              entry.threadId !== anchor.sessionId)
          ) {
            continue
          }
          selected.set(anchor.id, anchor)
          const { sessionId, position } = anchor
          if (entry.withPreviousMessages && entry.withPreviousMessages > 0) {
            windows.push({
              sessionId,
              position,
              direction: 'DESC',
              limit: entry.withPreviousMessages,
            })
          }
          if (entry.withNextMessages && entry.withNextMessages > 0) {
            windows.push({
              sessionId,
              position,
              direction: 'ASC',
              limit: entry.withNextMessages,
            })
          }
        }
        const neighbors = await chatMessages.queryWindows(db, windows)
        for (const row of neighbors) {
          selected.set(row.id, row)
        }
        const sign = direction === 'ASC' ? 1 : -1
        result = [...selected.values()].sort(
          (a, b) => sign * (a.createdAt.getTime() - b.createdAt.getTime()),
        )
      }
      return {
        page,
        perPage,
        total,
        hasMore:
          perPage !== false &&
          total > (includeTotal === false ? perPage : (page + 1) * perPage),
        messages: attachMessageOwners(result, owners),
      }
    })
  }

  override async listMessagesById({
    messageIds,
  }: Parameters<MemoryStorage['listMessagesById']>[0]) {
    if (!messageIds.length) {
      return { messages: [] }
    }
    return this.database.transaction(async (database) => {
      const db = database.getExecutor()
      const { chatSessions, chatMessages } = database.getRepositories()
      const rows = await chatMessages.batchQueryByIds(db, messageIds)
      const sessionIds = [...new Set(rows.map((row) => row.sessionId))]
      const sessions = await chatSessions.batchQueryByIds(db, sessionIds)
      const owners = new Map(sessions.map((row) => [row.id, row.resourceId]))
      return { messages: attachMessageOwners(rows, owners) }
    })
  }

  override async saveMessages({
    messages: incoming,
  }: Parameters<MemoryStorage['saveMessages']>[0]) {
    return this.database.transaction(async (database) => {
      const db = database.getExecutor()
      const { chatSessions, chatMessages } = database.getRepositories()
      for (const message of incoming) {
        const { threadId, resourceId, id, role, content, createdAt } = message
        if (!threadId || !resourceId) {
          throw new AppError(ErrorCodes.ILLEGAL_PARAM, '消息缺少会话或资源 ID')
        }
        const thread = await chatSessions.lock(db, threadId)
        if (!thread) {
          throw new AppError(ErrorCodes.CHAT_SESSION_NOT_FOUND)
        }
        if (thread.resourceId !== resourceId) {
          throw new AppError(ErrorCodes.ILLEGAL_PARAM, '会话资源归属不一致')
        }
        const existing = await chatMessages.queryById(db, id)
        if (existing && existing.sessionId !== threadId) {
          throw new AppError(ErrorCodes.ILLEGAL_PARAM, '消息已属于其他会话')
        }
        const updatedAt = new Date()
        const affected = existing
          ? await chatMessages.update(db, { id, role, content, updatedAt })
          : await chatMessages.insert(db, {
              sessionId: threadId,
              id,
              position: 0,
              role,
              version: 'v1',
              content,
              createdAt,
              updatedAt,
            })
        if (!affected) {
          throw new AppError(ErrorCodes.CHAT_MESSAGE_SAVE_FAILED)
        }
        if (!(await chatSessions.update(db, { id: thread.id, updatedAt }))) {
          throw new AppError(ErrorCodes.CHAT_SESSION_UPDATE_FAILED)
        }
      }
      return { messages: incoming }
    })
  }

  override async updateMessages({
    messages: changes,
  }: Parameters<MemoryStorage['updateMessages']>[0]) {
    return this.database.transaction(async (database) => {
      const db = database.getExecutor()
      const updated: MastraDBMessage[] = []
      for (const change of changes) {
        const message = await this.repositories.chatMessages.queryById(
          db,
          change.id,
        )
        if (!message) {
          continue
        }
        const thread = await this.repositories.chatSessions.lock(
          db,
          message.sessionId,
        )
        if (!thread) {
          continue
        }
        if (
          (change.threadId && change.threadId !== thread.id) ||
          (change.resourceId && change.resourceId !== thread.resourceId)
        ) {
          throw new AppError(ErrorCodes.ILLEGAL_PARAM, '消息归属不一致')
        }
        const content = change.content
          ? {
              ...message.content,
              ...change.content,
              metadata: {
                ...message.content.metadata,
                ...change.content.metadata,
              },
            }
          : message.content
        const updatedAt = new Date()
        const record = {
          ...message,
          content,
          role: change.role ?? message.role,
          updatedAt,
        }
        if (!(await this.repositories.chatMessages.update(db, record))) {
          throw new AppError(ErrorCodes.CHAT_MESSAGE_UPDATE_FAILED)
        }
        if (
          !(await this.repositories.chatSessions.update(db, {
            id: thread.id,
            updatedAt,
          }))
        ) {
          throw new AppError(ErrorCodes.CHAT_SESSION_UPDATE_FAILED)
        }
        updated.push(toMessage(record, thread.resourceId))
      }
      return updated
    })
  }

  override async deleteMessages(ids: string[]) {
    await this.database.transaction(async (database) => {
      const db = database.getExecutor()
      const { chatSessions, chatMessages } = database.getRepositories()
      const sessionIds = new Set<string>()
      for (const id of new Set(ids)) {
        const message = await chatMessages.queryById(db, id)
        if (!message) {
          continue
        }
        const thread = await chatSessions.lock(db, message.sessionId)
        if (!(await chatMessages.delete(db, id))) {
          throw new AppError(ErrorCodes.CHAT_MESSAGE_DELETE_FAILED)
        }
        if (thread) {
          sessionIds.add(thread.id)
        }
      }
      for (const sessionId of sessionIds) {
        if (!(await chatSessions.update(db, { id: sessionId }))) {
          throw new AppError(ErrorCodes.CHAT_SESSION_UPDATE_FAILED)
        }
      }
    })
  }
}
