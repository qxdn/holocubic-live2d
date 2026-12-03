import { createAgent, createModel } from '../agent/index.ts'
import { mastra } from '../mastra/index.ts'
import { registerCharacter } from './registry.ts'
import { buildSystemPrompt } from './definition.ts'
import type { Character } from './definition.ts'

type CharacterDefinition = Character & {
  readonly agentId?: string
}

/** Builds, registers, and returns a complete Character from its definition. */
export function createCharacter({
  id,
  runtime,
  tools,
  agentId = id,
  name,
  agentModel,
  renderModel,
  speech,
  persona,
  worldBook,
  innerMonologue = true,
}: CharacterDefinition): Character {
  const systemPrompt = buildSystemPrompt({ persona, worldBook, innerMonologue })
  const character: Character = {
    id,
    runtime,
    tools,
    agentModel,
    name,
    renderModel,
    speech,
    persona,
    worldBook,
    innerMonologue,
  }
  const agent = createAgent({
    id: agentId,
    character,
    instructions: systemPrompt,
    model: createModel(agentModel.provider, agentModel.modelId),
  })
  mastra.addAgent(agent, id)
  registerCharacter(character)
  return character
}
