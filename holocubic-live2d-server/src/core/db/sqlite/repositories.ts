import { sql, type SQL } from 'drizzle-orm'
import { LibSQLTransaction } from 'drizzle-orm/libsql'
import { AppError, ErrorCodes } from '../../errors/index.ts'
import type {
  ChatMessageQuery,
  ChatMessageRepository,
  ChatMessageWindow,
  ChatSessionRepository,
} from '../repositories/chat.ts'
import type {
  Live2dModelRecord,
  Live2dModelRepository,
  Live2dMotionRecord,
  Live2dMotionRepository,
  Repositories,
} from '../repositories/index.ts'
import type {
  BaseRecord,
  ChatMessageRecord,
  ChatSessionRecord,
} from '../repositories/records.ts'
import type { DbExecutor } from './executor.ts'

// SQLite 行类型和查询列。
/** SQLite 保存 Unix 毫秒，仓库对外返回 Date。 */
type SqliteRow<T extends BaseRecord> = Omit<T, 'createdAt' | 'updatedAt'> & {
  createdAt: number
  updatedAt: number
}

type ModelRow = SqliteRow<Live2dModelRecord>
type MotionRow = SqliteRow<Live2dMotionRecord>

/** SQLite 的 TEXT 列保存序列化后的 JSON。 */
type SessionRow = Omit<SqliteRow<ChatSessionRecord>, 'metadata'> & {
  metadata: string
}
type MessageRow = Omit<SqliteRow<ChatMessageRecord>, 'content'> & {
  content: string
}

const sessionColumns = sql`id, character_id AS characterId, resource_id AS resourceId,
  title, COALESCE(metadata, '{}') AS metadata,
  created_at AS createdAt, updated_at AS updatedAt`
const messageColumns = sql`session_id AS sessionId, id, position, role, version, content,
  created_at AS createdAt, updated_at AS updatedAt`

// 查询结果转换。
function toRecord<T extends { createdAt: number; updatedAt: number }>(row: T) {
  return {
    ...row,
    createdAt: new Date(row.createdAt),
    updatedAt: new Date(row.updatedAt),
  }
}

function toSession(row: SessionRow): ChatSessionRecord {
  return {
    ...toRecord(row),
    metadata: JSON.parse(row.metadata) as ChatSessionRecord['metadata'],
  }
}

function toMessage(row: MessageRow): ChatMessageRecord {
  return {
    ...toRecord(row),
    content: JSON.parse(row.content) as ChatMessageRecord['content'],
  }
}

/** 执行写入语句并返回数据库报告的影响行数。 */
async function runAffectedRows(
  db: DbExecutor,
  statement: SQL,
): Promise<number> {
  const result = await db.run(statement)
  return result.rowsAffected
}

// 仓库实现。
/** SQLite 模型查询实现，不保存连接或事务状态。 */
export class SqliteLive2dModelRepository implements Live2dModelRepository {
  async findById(executor: DbExecutor, id: string) {
    const [row] = await executor.all<ModelRow>(sql`
      SELECT id, name, url, created_at AS createdAt, updated_at AS updatedAt
      FROM live2d_models WHERE id = ${id}
    `)
    return row ? toRecord(row) : null
  }

  async page(executor: DbExecutor, options: { offset: number; limit: number }) {
    const rows = await executor.all<ModelRow>(sql`
      SELECT id, name, url, created_at AS createdAt, updated_at AS updatedAt
      FROM live2d_models ORDER BY id ASC
      LIMIT ${options.limit} OFFSET ${options.offset}
    `)
    return rows.map(toRecord)
  }

  async count(
    executor: DbExecutor,
    // 与 page 保持相同签名，分页参数不参与总数查询。
    _options: { offset: number; limit: number },
  ) {
    void _options
    const row = await executor.get<{ total: number }>(sql`
      SELECT COUNT(*) AS total FROM live2d_models
    `)
    return row.total
  }
}

/** SQLite 动作查询实现，不保存连接或事务状态。 */
export class SqliteLive2dMotionRepository implements Live2dMotionRepository {
  async findByModelId(executor: DbExecutor, modelId: string) {
    const rows = await executor.all<MotionRow>(sql`
      SELECT id, model_id AS modelId, name, description,
             created_at AS createdAt, updated_at AS updatedAt
      FROM live2d_motions WHERE model_id = ${modelId} ORDER BY id ASC
    `)
    return rows.map(toRecord)
  }

  async findByModelIds(executor: DbExecutor, modelIds: string[]) {
    if (modelIds.length === 0) {
      return []
    }
    const ids = sql.join(
      modelIds.map((id) => sql`${id}`),
      sql`, `,
    )
    const rows = await executor.all<MotionRow>(sql`
      SELECT id, model_id AS modelId, name, description,
             created_at AS createdAt, updated_at AS updatedAt
      FROM live2d_motions WHERE model_id IN (${ids}) ORDER BY id ASC
    `)
    return rows.map(toRecord)
  }
}

/** 访问预建的会话表，由调用方传入连接或事务执行器。 */
export class SqliteChatSessionRepository implements ChatSessionRepository {
  /** 写事务已通过 BEGIN IMMEDIATE 取得写锁，可直接查询会话。 */
  async lock(
    db: DbExecutor,
    id: string,
  ): Promise<ChatSessionRecord | undefined> {
    const isTransaction: boolean = db instanceof LibSQLTransaction
    if (!isTransaction) {
      throw new AppError(ErrorCodes.LOCK_ERROR, '加锁必须在事务内执行')
    }
    return this.queryById(db, id)
  }

  async queryById(db: DbExecutor, id: string) {
    const [row] = await db.all<SessionRow>(sql`
      SELECT ${sessionColumns} FROM chat_sessions WHERE id = ${id}
    `)
    return row ? toSession(row) : undefined
  }

  async batchQueryByIds(db: DbExecutor, ids: string[], resourceId?: string) {
    if (!ids.length) {
      return []
    }
    const rows = await db.all<SessionRow>(sql`
      SELECT ${sessionColumns} FROM chat_sessions
      WHERE id IN (${sql.join(
        ids.map((id) => sql`${id}`),
        sql`, `,
      )})
      ${resourceId === undefined ? sql`` : sql`AND resource_id = ${resourceId}`}
    `)
    return rows.map(toSession)
  }

  async queryByIdAndResourceId(db: DbExecutor, id: string, resourceId: string) {
    const [row] = await db.all<SessionRow>(sql`
      SELECT ${sessionColumns} FROM chat_sessions
      WHERE id = ${id} AND resource_id = ${resourceId}
    `)
    return row ? toSession(row) : undefined
  }

  async queryList(db: DbExecutor) {
    const rows = await db.all<SessionRow>(
      sql`SELECT ${sessionColumns} FROM chat_sessions`,
    )
    return rows.map(toSession)
  }

  async insert(db: DbExecutor, record: ChatSessionRecord) {
    const metadata = JSON.stringify(record.metadata)
    return runAffectedRows(
      db,
      sql`INSERT INTO chat_sessions
      (id, character_id, resource_id, title, metadata, created_at, updated_at)
      VALUES (${record.id}, ${record.characterId}, ${record.resourceId}, ${record.title},
        ${metadata}, ${record.createdAt.getTime()}, ${record.updatedAt.getTime()})`,
    )
  }

  async update(
    db: DbExecutor,
    record: Parameters<ChatSessionRepository['update']>[1],
  ) {
    const assignments = []
    if (record.resourceId != null) {
      assignments.push(sql`resource_id = ${record.resourceId}`)
    }
    if (record.title != null) {
      assignments.push(sql`title = ${record.title}`)
    }
    if (record.metadata != null) {
      assignments.push(sql`metadata = ${JSON.stringify(record.metadata)}`)
    }
    assignments.push(
      sql`updated_at = ${record.updatedAt?.getTime() ?? Date.now()}`,
    )

    return runAffectedRows(
      db,
      sql`
      UPDATE chat_sessions SET ${sql.join(assignments, sql`, `)}
      WHERE id = ${record.id}
    `,
    )
  }

  async delete(db: DbExecutor, id: string) {
    return runAffectedRows(db, sql`DELETE FROM chat_sessions WHERE id = ${id}`)
  }
}

/** 访问预建的消息表，读写时转换正文 JSON 和 Unix 毫秒时间戳。 */
export class SqliteChatMessageRepository implements ChatMessageRepository {
  async batchQueryByIds(db: DbExecutor, ids: string[]) {
    if (!ids.length) {
      return []
    }
    const rows = await db.all<MessageRow>(sql`
      SELECT ${messageColumns} FROM chat_messages
      WHERE id IN (${sql.join(
        ids.map((id) => sql`${id}`),
        sql`, `,
      )})
    `)
    return rows.map(toMessage)
  }

  private messageConditions({ sessionIds, filter }: ChatMessageQuery) {
    const ids = sql.join(
      sessionIds.map((id) => sql`${id}`),
      sql`, `,
    )
    const filters = [sql`session_id IN (${ids})`]
    const range = filter?.dateRange
    if (range?.start) {
      const operator = range.startExclusive ? sql`>` : sql`>=`
      filters.push(sql`created_at ${operator} ${range.start.getTime()}`)
    }
    if (range?.end) {
      const operator = range.endExclusive ? sql`<` : sql`<=`
      filters.push(sql`created_at ${operator} ${range.end.getTime()}`)
    }
    for (const [key, value] of Object.entries(filter?.metadata ?? {})) {
      const type = JSON.stringify(value)
      filters.push(sql`EXISTS (
        SELECT 1 FROM json_each(chat_messages.content, '$.metadata') AS metadata
        WHERE metadata.key = ${key}
          AND CASE json_type(${type})
            WHEN 'real' THEN metadata.type IN ('real', 'integer')
            WHEN 'integer' THEN metadata.type IN ('real', 'integer')
            ELSE metadata.type = json_type(${type})
          END
          AND metadata.value IS json_extract(${type}, '$')
      )`)
    }

    return sql.join(filters, sql` AND `)
  }

  async page(
    db: DbExecutor,
    query: Parameters<ChatMessageRepository['page']>[1],
  ) {
    if (!query.sessionIds.length) {
      return []
    }
    const sort = query.direction === 'ASC' ? sql`ASC` : sql`DESC`
    const pagination =
      query.limit === undefined
        ? sql``
        : sql`LIMIT ${query.limit} OFFSET ${query.offset ?? 0}`
    const rows = await db.all<MessageRow>(sql`
      SELECT ${messageColumns} FROM chat_messages
      WHERE ${this.messageConditions(query)}
      ORDER BY created_at ${sort}
      ${pagination}
    `)
    return rows.map(toMessage)
  }

  async count(db: DbExecutor, query: ChatMessageQuery) {
    if (!query.sessionIds.length) {
      return 0
    }
    const row = await db.get<{ total: number }>(sql`
      SELECT COUNT(*) AS total FROM chat_messages
      WHERE ${this.messageConditions(query)}
    `)
    return row.total
  }

  async queryWindows(db: DbExecutor, windows: ChatMessageWindow[]) {
    if (!windows.length) {
      return []
    }
    const queries = windows.map(({ sessionId, position, direction, limit }) => {
      const operator = direction === 'ASC' ? sql`>` : sql`<`
      const sort = direction === 'ASC' ? sql`ASC` : sql`DESC`
      return sql`SELECT * FROM (
        SELECT ${messageColumns} FROM chat_messages
        WHERE session_id = ${sessionId} AND position ${operator} ${position}
        ORDER BY position ${sort} LIMIT ${limit}
      )`
    })
    const rows = await db.all<MessageRow>(sql.join(queries, sql` UNION ALL `))
    return rows.map(toMessage)
  }

  async queryById(db: DbExecutor, id: string) {
    const [row] = await db.all<MessageRow>(
      sql`SELECT ${messageColumns} FROM chat_messages WHERE id = ${id}`,
    )
    return row ? toMessage(row) : undefined
  }

  async insert(db: DbExecutor, record: ChatMessageRecord) {
    // 位置为 0 时，在插入语句内计算会话末尾的位置。
    const position =
      record.position === 0
        ? sql`(SELECT COALESCE(MAX(position), 0) + 1 FROM chat_messages WHERE session_id = ${record.sessionId})`
        : record.position
    return runAffectedRows(
      db,
      sql`INSERT INTO chat_messages
      (session_id, id, position, role, version, content, created_at, updated_at)
      VALUES (${record.sessionId}, ${record.id}, ${position}, ${record.role}, ${record.version},
        ${JSON.stringify(record.content)}, ${record.createdAt.getTime()}, ${record.updatedAt.getTime()})`,
    )
  }

  async update(
    db: DbExecutor,
    record: Parameters<ChatMessageRepository['update']>[1],
  ) {
    const assignments = []
    if (record.role != null) {
      assignments.push(sql`role = ${record.role}`)
    }
    if (record.content != null) {
      assignments.push(sql`content = ${JSON.stringify(record.content)}`)
    }
    if (record.updatedAt != null) {
      assignments.push(sql`updated_at = ${record.updatedAt.getTime()}`)
    }
    if (assignments.length === 0) {
      return 0
    }

    return runAffectedRows(
      db,
      sql`
      UPDATE chat_messages SET ${sql.join(assignments, sql`, `)}
      WHERE id = ${record.id}
    `,
    )
  }

  async delete(db: DbExecutor, id: string) {
    return runAffectedRows(db, sql`DELETE FROM chat_messages WHERE id = ${id}`)
  }

  async deleteBySession(db: DbExecutor, sessionId: string) {
    return runAffectedRows(
      db,
      sql`DELETE FROM chat_messages WHERE session_id = ${sessionId}`,
    )
  }
}

/** 组装时注入一次，普通连接和所有事务复用同一组无状态实例。 */
export const sqliteRepositories: Repositories = {
  chatSessions: new SqliteChatSessionRepository(),
  chatMessages: new SqliteChatMessageRepository(),
  live2dModels: new SqliteLive2dModelRepository(),
  live2dMotions: new SqliteLive2dMotionRepository(),
}
