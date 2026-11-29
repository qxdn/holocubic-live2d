import { Mastra } from '@mastra/core/mastra'
import { MastraCompositeStore } from '@mastra/core/storage'
import type { Database } from '../db/index.ts'
import { SqliteMemoryStorage } from './memory-storage.ts'

/** 服务启动时创建，由聊天入口共用。 */
export let mastra: Mastra

/** 数据库就绪后构造 Mastra，供角色注册和聊天入口使用。 */
export function initMastra(database: Database) {
  mastra = new Mastra({
    storage: new MastraCompositeStore({
      id: 'app-storage',
      domains: { memory: new SqliteMemoryStorage(database) },
    }),
  })
}
