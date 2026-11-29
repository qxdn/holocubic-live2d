import type { UIMessage, UIMessageChunk } from 'ai'
import type { Character } from '../character/definition.ts'
import type { ServiceContext } from '../context.ts'

export interface AgentRunInput<Message> {
  character: Character
  messages: Message[]
  serviceContext: ServiceContext
  abortSignal?: AbortSignal
}

export type AgentTextMessage =
  | { role: 'system'; content: string }
  | { role: 'user'; content: string }
  | { role: 'assistant'; content: string }

export interface AgentEngine {
  generate(input: AgentRunInput<AgentTextMessage>): Promise<{ text: string }>
  stream(
    input: AgentRunInput<UIMessage> & {
      conversation?: { sessionId: string; resourceId: string }
    },
    onError: (error: unknown) => string,
  ): Promise<ReadableStream<UIMessageChunk>>
}
