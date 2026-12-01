import { createAgent, type createModel } from '../agent/index.ts'
import { mastra } from '../mastra/index.ts'
import { registerCharacter } from './registry.ts'
import { buildSystemPrompt } from './definition.ts'
import type { Character } from './definition.ts'

type CharacterDefinition = Character & {
  readonly agentId?: string
  readonly agentModel: ReturnType<typeof createModel>
}

/** Builds, registers, and returns a complete Character from its definition. */
export function createCharacter({
  id,
  runtime,
  agentId = id,
  name,
  agentModel,
  model,
  speech,
  persona,
  worldBook,
  innerMonologue = true,
}: CharacterDefinition): Character {
  const systemPrompt = buildSystemPrompt({ persona, worldBook, innerMonologue })
  const agent = createAgent({
    id: agentId,
    name,
    instructions: systemPrompt,
    model: agentModel,
  })
  const character: Character = {
    id,
    runtime,
    name,
    model,
    speech,
    persona,
    worldBook,
    innerMonologue,
  }
  mastra.addAgent(agent, id)
  registerCharacter(character)
  return character
}
