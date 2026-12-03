import { createTool } from '@mastra/core/tools'
import { AppError, ErrorCodes } from '../errors/index.ts'
import type { BaseTool } from '../tools/base-tool.ts'

export function toMastraTool<Input, Output>(tool: BaseTool<Input, Output>) {
  const id = tool.getId()
  const description = tool.getDescription()
  const execution = tool.getExecution()
  const execute = execution === 'server' ? tool.getExecutor() : undefined
  if (execution === 'server' && !execute) {
    throw new AppError(
      ErrorCodes.TOOL_SERVER_EXECUTOR_MISSING,
      `${id} 服务端工具必须实现 execute()`,
    )
  }
  return createTool({
    id,
    description,
    inputSchema: tool.getInputSchema(),
    outputSchema: tool.getOutputSchema(),
    execute,
  })
}
