import { handleChatStream } from '@mastra/ai-sdk'
import type { Mastra } from '@mastra/core/mastra'
import { RequestContext } from '@mastra/core/request-context'
import type { AgentEngine, AgentRunInput, AgentTextMessage } from './engine.ts'

export class MastraAgentEngine implements AgentEngine {
  constructor(private readonly mastra: Mastra) {}

  async generate(input: AgentRunInput<AgentTextMessage>) {
    const result = await this.mastra
      .getAgent(input.character.id)
      .generate(input.messages, {
        requestContext: createRequestContext(input),
        abortSignal: input.abortSignal,
      })
    return { text: result.text }
  }

  stream(...[input, onError]: Parameters<AgentEngine['stream']>) {
    const { conversation } = input
    return handleChatStream({
      mastra: this.mastra,
      agentId: input.character.id,
      version: 'v7',
      params: {
        messages: input.messages,
        memory: conversation
          ? { thread: conversation.sessionId, resource: conversation.resourceId }
          : undefined,
        requestContext: createRequestContext(input),
        abortSignal: input.abortSignal,
      },
      sendReasoning: true,
      onError,
    })
  }
}

function createRequestContext({
  character,
  serviceContext,
}: AgentRunInput<unknown>) {
  const requestContext = new RequestContext<{
    modelType: typeof character.renderModel.type
    modelId: string
    serviceContext: typeof serviceContext
  }>()
  requestContext.set('modelType', character.renderModel.type)
  requestContext.set('modelId', character.renderModel.modelId)
  requestContext.set('serviceContext', serviceContext)
  return requestContext
}
