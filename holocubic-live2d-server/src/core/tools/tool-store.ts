import type { BaseTool } from './base-tool.ts'
import type { Character } from '../character/definition.ts'
import type { ServiceContext } from '../context.ts'
import { AppError, ErrorCodes } from '../errors/index.ts'

/** ServiceContext 仅供本次工具解析使用，请勿将其保存到工具实例或缓存中。 */
type ToolFactory<Input, Output> = (
  character: Character,
  context: ServiceContext,
) => Promise<BaseTool<Input, Output>>

const tools = new Map<string, ToolFactory<unknown, unknown>>()

export function registerToolFactory<Input, Output>(
  id: string,
  factory: ToolFactory<Input, Output>,
) {
  tools.set(id, factory as unknown as ToolFactory<unknown, unknown>)
}

export function resolveCharacterTools(character: Character, context: ServiceContext) {
  const factories = character.tools.map((id) => {
    const factory = tools.get(id)
    if (!factory) {
      throw new AppError(
        ErrorCodes.ILLEGAL_PARAM,
        `${character.id} 配置了未注册的工具 ${id}`,
      )
    }
    return factory
  })
  return Promise.all(factories.map((factory) => factory(character, context)))
}
