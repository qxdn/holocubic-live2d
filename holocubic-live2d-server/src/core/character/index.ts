import { createDeepseekWhaleCharacter } from './deepseek-whale.ts'
import { createTestCharacter } from './test.ts'

export { buildSystemPrompt } from './definition.ts'
export type { Character, CharacterSpeechConfig } from './definition.ts'
export { createCharacter } from './create-character.ts'
export { getCharacter, registerCharacter } from './registry.ts'

/** 在 Mastra 初始化后注册内置角色。 */
export function initCharacters() {
  createTestCharacter()
  createDeepseekWhaleCharacter()
}
