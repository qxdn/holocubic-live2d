-- SQLite 表结构；时间使用 Unix 毫秒时间戳，不创建外键。
-- group 和 index 从 .model3.json 解析，不在数据库中保存。
-- updated_at 由服务端在更新记录时维护。
-- Live2D 模型。
CREATE TABLE live2d_models (
    -- 稳定的模型标识，用于客户端选择模型。
    id TEXT PRIMARY KEY NOT NULL,
    -- 展示名称，允许重复。
    name TEXT NOT NULL,
    -- 模型入口文件 .model3.json 的资源地址。
    url TEXT NOT NULL,
    -- 创建和最后更新时间，单位为 Unix 毫秒。
    created_at INTEGER NOT NULL DEFAULT (CAST(strftime('%s', 'now') AS INTEGER) * 1000),
    updated_at INTEGER NOT NULL DEFAULT (CAST(strftime('%s', 'now') AS INTEGER) * 1000)
);

-- 模型动作定义；播放分组和索引由客户端解析模型文件。
CREATE TABLE live2d_motions (
    -- 稳定的动作记录标识。
    id TEXT PRIMARY KEY NOT NULL,
    -- 逻辑关联 live2d_models.id，不创建外键。
    model_id TEXT NOT NULL,
    -- 动作名称，与前端动作表一致。
    name TEXT NOT NULL,
    -- 动作描述，供 Agent 判断何时调用。
    description TEXT NOT NULL DEFAULT '',
    -- 创建和最后更新时间，单位为 Unix 毫秒。
    created_at INTEGER NOT NULL DEFAULT (CAST(strftime('%s', 'now') AS INTEGER) * 1000),
    updated_at INTEGER NOT NULL DEFAULT (CAST(strftime('%s', 'now') AS INTEGER) * 1000),
    -- 同一模型内的动作名称唯一。
    CONSTRAINT uq_live2d_motions_model_name UNIQUE (model_id, name)
);

-- 对话会话。初版每个会话绑定一个角色。
CREATE TABLE chat_sessions (
    id TEXT PRIMARY KEY NOT NULL,
    character_id TEXT NOT NULL,
    -- 对应 Mastra Memory 的 resourceId，标识会话归属的资源，例如用户 ID。
    resource_id TEXT NOT NULL,
    -- 会话标题。
    title TEXT NOT NULL,
    -- JSON 对象。model 为最近一次成功回复的 { provider, id }。
    -- usage 为会话累计回复生成用量 { inputTokens, outputTokens }。
    metadata TEXT NOT NULL DEFAULT '{}',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
);

-- 每行一条消息。客户端可按 position 读取完整历史。
CREATE TABLE chat_messages (
    -- 逻辑关联 chat_sessions.id。
    session_id TEXT NOT NULL,
    id TEXT NOT NULL,
    -- 会话内从 1 开始的消息顺序。
    position INTEGER NOT NULL,
    -- 消息角色，例如 user、assistant 或 system。
    role TEXT NOT NULL,
    -- 本项目的消息存储格式版本。
    version TEXT NOT NULL DEFAULT 'v1',
    -- Mastra 消息正文 JSON，包含 format、parts 和可选 metadata。
    -- 助手消息的 metadata 保存实际模型和本次生成的 token 用量，结构同会话 metadata。
    content TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (session_id, id),
    UNIQUE (session_id, position)
);

-- Mastra 按消息 ID 查找和更新消息，ID 在所有会话中唯一。
CREATE UNIQUE INDEX uq_chat_messages_id ON chat_messages (id);
