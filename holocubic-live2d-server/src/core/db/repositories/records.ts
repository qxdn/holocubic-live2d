/** 持久化记录共用的标识和时间戳。 */
export interface BaseRecord {
  /** 记录标识。 */
  id: string
  /** 记录创建时间。 */
  createdAt: Date
  /** 记录最后更新时间。 */
  updatedAt: Date
}

/** 数据库存储的模型；动作资源由模型入口文件解析。 */
export interface Live2dModelRecord extends BaseRecord {
  /** 模型的展示名称。 */
  name: string
  /** 模型入口文件（.model3.json）的资源地址。 */
  url: string
}

/** 动作名称须与资源解析使用的名称一致，不保存 group 和 index。 */
export interface Live2dMotionRecord extends BaseRecord {
  /** 动作所属模型的唯一标识，对应 Live2dModelRecord.id。 */
  modelId: string
  /** 资源解析时使用的动作名称，用于匹配实际动作。 */
  name: string
  /** 动作的语义描述，用于说明动作的含义或适用场景。 */
  description: string
}

/** 会话归属和统计元数据。 */
export interface ChatSessionRecord extends BaseRecord {
  characterId: string
  /** Mastra Memory 的资源标识，用于归属和查询同一资源下的会话。 */
  resourceId: string
  title: string
  /** JSON 元数据，包括最近使用的模型和累计 token 用量。 */
  metadata: Record<string, unknown>
}

/** 单条会话消息，包含有序的内容片段。 */
export interface ChatMessageRecord extends BaseRecord {
  sessionId: string
  /** 会话内从 1 开始的顺序。 */
  position: number
  /** Mastra 消息角色。signal 表示注入 Agent 上下文的事件或状态。 */
  role: 'user' | 'assistant' | 'system' | 'signal'
  /** 应用的存储格式版本。 */
  version: string
  /** Mastra 消息正文，包括片段和可选的消息级元数据。 */
  content: {
    format: number
    parts: unknown[]
    metadata?: Record<string, unknown>
  }
}
