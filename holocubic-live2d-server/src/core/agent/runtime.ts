import { mastra } from '../mastra/index.ts'
import type { AgentEngine } from './engine.ts'
import { MastraAgentEngine } from './mastra-engine.ts'

export const agentEngine: AgentEngine = new MastraAgentEngine(mastra)
