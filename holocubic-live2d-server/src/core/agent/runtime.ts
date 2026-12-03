import { mastra } from '../mastra/index.ts'
import type { Character } from '../character/definition.ts'
import type { AgentEngine } from './engine.ts'
import { MastraAgentEngine } from './mastra-engine.ts'

// Resolve the live instance after initMastra has initialized storage.
const mastraEngine = () => new MastraAgentEngine(mastra)

const mastraAgentEngine: AgentEngine = {
  generate: (input) => mastraEngine().generate(input),
  stream: (input, onError) => mastraEngine().stream(input, onError),
}

const runtimes: Record<Character['runtime'], AgentEngine> = {
  mastra: mastraAgentEngine,
}

/** Resolves both generation modes for the requested runtime. */
export function getAgentEngine(runtime: Character['runtime']): AgentEngine {
  return runtimes[runtime]
}
