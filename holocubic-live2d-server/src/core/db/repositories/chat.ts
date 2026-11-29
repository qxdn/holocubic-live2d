import type { DbExecutor } from '../sqlite/executor.ts'
import type { ChatMessageRecord, ChatSessionRecord } from './records.ts'

/** Session persistence scoped by the supplied connection or transaction. */
export interface ChatSessionRepository {
  batchQueryByIds(
    db: DbExecutor,
    ids: string[],
    resourceId?: string,
  ): Promise<ChatSessionRecord[]>
  /** 在写事务内锁定并读取会话。 */
  lock(db: DbExecutor, id: string): Promise<ChatSessionRecord | undefined>
  queryById(db: DbExecutor, id: string): Promise<ChatSessionRecord | undefined>
  /** 按会话 ID 和资源归属查询。 */
  queryByIdAndResourceId(
    db: DbExecutor,
    id: string,
    resourceId: string,
  ): Promise<ChatSessionRecord | undefined>
  queryList(db: DbExecutor): Promise<ChatSessionRecord[]>
  insert(db: DbExecutor, record: ChatSessionRecord): Promise<number>
  update(
    db: DbExecutor,
    record: Pick<ChatSessionRecord, 'id'> &
      Partial<
        Pick<
          ChatSessionRecord,
          'resourceId' | 'title' | 'metadata' | 'updatedAt'
        >
      >,
  ): Promise<number>
  delete(db: DbExecutor, id: string): Promise<number>
}

export interface ChatMessageQuery {
  sessionIds: string[]
  filter?: {
    dateRange?: {
      start?: Date
      end?: Date
      startExclusive?: boolean
      endExclusive?: boolean
    }
    metadata?: Record<string, string | number | boolean | null>
  }
}

export interface ChatMessageWindow {
  sessionId: string
  position: number
  direction: 'ASC' | 'DESC'
  limit: number
}

/** Message persistence shared by the Mastra adapter and chat services. */
export interface ChatMessageRepository {
  batchQueryByIds(db: DbExecutor, ids: string[]): Promise<ChatMessageRecord[]>
  page(
    db: DbExecutor,
    query: ChatMessageQuery & {
      direction: 'ASC' | 'DESC'
      offset?: number
      limit?: number
    },
  ): Promise<ChatMessageRecord[]>
  count(db: DbExecutor, query: ChatMessageQuery): Promise<number>
  queryWindows(
    db: DbExecutor,
    windows: ChatMessageWindow[],
  ): Promise<ChatMessageRecord[]>
  queryById(db: DbExecutor, id: string): Promise<ChatMessageRecord | undefined>
  /** 插入时 position 为 0 表示追加到会话末尾。 */
  insert(db: DbExecutor, record: ChatMessageRecord): Promise<number>
  update(
    db: DbExecutor,
    record: Pick<ChatMessageRecord, 'id'> &
      Partial<Pick<ChatMessageRecord, 'role' | 'content' | 'updatedAt'>>,
  ): Promise<number>
  delete(db: DbExecutor, id: string): Promise<number>
  deleteBySession(db: DbExecutor, sessionId: string): Promise<number>
}
