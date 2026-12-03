import { z } from 'zod'
import { BaseTool } from '../base-tool.ts'
import { registerToolFactory } from '../tool-store.ts'
import { AppError, ErrorCodes } from '../../errors/index.ts'
import { getLive2dModel } from '../../services/live2d.ts'
import type { Live2dModel } from '../../../models/live2d.ts'

/** 仅声明客户端动作工具，由前端调用 Live2DHandle.playMotion(name)。 */
export class Live2dTool extends BaseTool<{ name: string }, boolean> {
  static readonly id = 'live2d_motion'

  constructor(private readonly model: Live2dModel) {
    super()
  }

  override getId() {
    return Live2dTool.id
  }

  override getDescription() {
    return '让前端 Live2D 角色播放指定动作。返回值表示是否成功开始播放，不代表播放结束。'
  }

  override getExecution() {
    return 'client' as const
  }

  public override getInputSchema() {
    return z.object({
      name: z
        .enum(this.model.motions.map((motion) => motion.name))
        .describe(
          `当前模型为 ${this.model.name}，不会自动切换模型。\n${this.model.motions
            .map((motion) => `${motion.name}：${motion.desc}`)
            .join('\n')}`,
        ),
    })
  }

  public override getOutputSchema() {
    return z.boolean()
  }
}

registerToolFactory(Live2dTool.id, async (character, context) => {
  if (character.renderModel.type !== 'live2d') {
    throw new AppError(
      ErrorCodes.ILLEGAL_PARAM,
      `${character.id} 的 ${Live2dTool.id} 工具需要 Live2D 模型`,
    )
  }
  const model = await getLive2dModel(context, character.renderModel.modelId)
  if (!model) {
    throw new AppError(ErrorCodes.LIVE2D_MODEL_NOT_FOUND)
  }
  return new Live2dTool(model)
})
