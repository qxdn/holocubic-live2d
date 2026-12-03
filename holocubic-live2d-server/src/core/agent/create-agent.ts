import type { ServiceContext } from '../context.ts'
import { Agent } from '@mastra/core/agent'
import type { Character } from '../character/definition.ts'
import { Memory } from '@mastra/memory'
import type { createModel } from './model.ts'
import { resolveCharacterTools } from '../tools/index.ts'
import { toMastraTool } from '../mastra/to-mastra-tool.ts'
import { getCharacterModel } from '../services/character-model.ts'
import { AppError, ErrorCodes } from '../errors/index.ts'
import { buildFrame2dPrompt } from './frame2d-prompt.ts'

/** 使用指定模型和角色启用的工具创建 Agent。 */
export function createAgent({
  id,
  character,
  instructions,
  model,
}: {
  id: string
  character: Character
  instructions: string
  model: ReturnType<typeof createModel>
}) {
  return new Agent({
    id,
    name: character.name,
    memory: new Memory(),
    tools: async ({ requestContext }) => {
      const tools = await resolveCharacterTools(
        character,
        requestContext.get<'serviceContext', ServiceContext>('serviceContext'),
      )
      return Object.fromEntries(
        tools.map((tool) => {
          const mastraTool = toMastraTool(tool)
          return [mastraTool.id, mastraTool]
        }),
      )
    },
    instructions: async ({ requestContext }) => {
      if (requestContext.get('modelType') !== 'frame2d') {
        return instructions
      }
      const model = await getCharacterModel(
        requestContext.get('serviceContext'),
        {
          type: 'frame2d',
          modelId: requestContext.get('modelId'),
        },
      )
      if (!model) {
        throw new AppError(ErrorCodes.LIVE2D_MODEL_NOT_FOUND)
      }
      return `${instructions}\n\n${buildFrame2dPrompt(model)}`
    },
    model,
  })
}
