import { ChatMessage } from "@/components/chat/message"
import { SpeechInput } from "@/components/chat/speech-input"
import { SpeechStreamInput } from "@/components/chat/speech-stream-input"
import { useControls } from "@/components/story-book"
import { ChatEmptyState } from "@/components/chat/empty-state"
import type { ChatStatus, UIMessage } from "ai"
import { SparklesIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { InputGroupAddon } from "@/components/ui/input-group"
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation"
import {
  PromptInput,
  PromptInputTextarea,
  PromptInputSubmit,
} from "@/components/ai-elements/prompt-input"

type ChatProps = {
  characterId: string
  messages: UIMessage[]
  status: ChatStatus
  error?: Error
  input: string
  onInputChange: (value: string) => void
  onSend: (text: string) => void
  onStop: () => void
  onRegenerate: () => void
}

/** Renders the chat UI using state and actions provided by the parent. */
export const Chat = ({
  characterId,
  messages,
  status,
  error,
  input,
  onInputChange,
  onSend,
  onStop,
  onRegenerate,
}: ChatProps) => {
  const busy = status === "submitted" || status === "streaming"
  const { speechMode } = useControls("Chat", {
    speechMode: {
      label: "语音输入",
      value: "single",
      options: { 单次录音: "single", 流式输入: "stream" },
    },
  })
  const Input = speechMode === "stream" ? SpeechStreamInput : SpeechInput
  return (
    <>
      {!messages.length ? (
        <ChatEmptyState
          icon={<SparklesIcon className="size-7" />}
          title="有什么可以帮你的？"
          description="聊聊想法、问个问题，或一起解决难题。"
        />
      ) : (
        <Conversation className="min-h-0 bg-chat-surface">
          <ConversationContent className="mx-auto w-full max-w-3xl gap-8 px-5 py-8 sm:px-8">
            {messages.map((message, index) => (
              <ChatMessage
                key={message.id}
                message={message}
                busy={busy}
                streaming={
                  busy &&
                  index === messages.length - 1 &&
                  message.role === "assistant"
                }
                isLast={index === messages.length - 1}
                onRegenerate={onRegenerate}
              />
            ))}
            {status === "submitted" ? (
              <p
                role="status"
                className="animate-pulse text-sm text-muted-foreground"
              >
                正在思考…
              </p>
            ) : null}
          </ConversationContent>
          <ConversationScrollButton aria-label="滚动到最新消息" />
        </Conversation>
      )}
      <div className="w-full shrink-0 border-t bg-background px-4 pt-3 pb-4 sm:px-8 sm:pb-6 dark:bg-card">
        {error ? (
          <div
            role="alert"
            className="mb-3 flex items-center justify-between gap-3 rounded-lg border border-destructive/30 px-4 py-2 text-sm"
          >
            <span>回复失败：{error.message}</span>
            <Button
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={onRegenerate}
            >
              重试
            </Button>
          </div>
        ) : null}
        <PromptInput
          className="[&>[data-slot=input-group]]:border-border [&>[data-slot=input-group]]:bg-chat-surface dark:[&>[data-slot=input-group]]:bg-muted"
          onSubmit={({ text }) => onSend(text)}
        >
          <PromptInputTextarea
            className="min-h-0 min-w-0 py-2.5 leading-6"
            aria-label="消息"
            placeholder="发送消息…"
            value={input}
            onChange={(event) => onInputChange(event.target.value)}
            disabled={busy}
          />
          <InputGroupAddon align="inline-end" className="shrink-0 self-end py-1.5">
            <Input
              key={`${speechMode}:${characterId}`}
              characterId={characterId}
              disabled={busy}
              onTranscript={(text) =>
                onInputChange(input ? `${input} ${text}` : text)
              }
            />
            <PromptInputSubmit
              status={status}
              onStop={onStop}
              disabled={!busy && !input.trim()}
              aria-label={busy ? "停止生成" : "发送消息"}
            />
          </InputGroupAddon>
        </PromptInput>
      </div>
    </>
  )
}
