import { useMemo, useRef, useState } from "react"
import { flushSync } from "react-dom"
import { button, folder, Leva } from "leva"
import { useChat } from "@ai-sdk/react"
import {
  DefaultChatTransport,
  lastAssistantMessageIsCompleteWithToolCalls,
} from "ai"
import { Chat } from "@/components/chat"
import { useTts } from "@/components/chat/use-tts"
import { toast } from "sonner"
import { getMotions } from "@/components/live2d"
import {
  CharacterStage,
  type CharacterStageHandle,
} from "@/components/character-stage"
import { StoryBook, useControls } from "@/components/story-book"
import {
  ArrowLeftIcon,
  MoonIcon,
  ScanFaceIcon,
  SparklesIcon,
  SquarePenIcon,
  SunIcon,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Contacts } from "@/components/contacts"
import { useTheme } from "@/components/theme-provider"
import { isDev } from "@/lib/env"

const modelUrls = {
  Haru: `${import.meta.env.BASE_URL}models/Haru/Haru.model3.json`,
  Hiyori: `${import.meta.env.BASE_URL}models/Hiyori/Hiyori.model3.json`,
}

const characterId = "testAgent"
const characterName = "测试助手"

/** Owns page layout and chat data flow; sessions reset on page reload. */
export const App = () => {
  const tts = useTts()
  const stageRef = useRef<CharacterStageHandle>(null)
  const { theme, setTheme } = useTheme()
  const [panel, setPanel] = useState<"contacts" | "chat" | "stage">("chat")

  const [{ modelUrl }] = useControls(
    () => ({
      Live2D: folder({
        modelUrl: {
          label: "模型",
          value: modelUrls.Hiyori,
          options: modelUrls,
        },
      }),
    }),
    []
  )

  const motions = getMotions(modelUrl)
  const [activeSessionId, setActiveSessionId] = useState<string>()
  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/chat",
        body: { characterId, sessionId: activeSessionId },
        fetch: async (input, init) => {
          const response = await globalThis.fetch(input, init)
          const sessionId = response.headers.get("X-Chat-Session-Id")
          if (response.ok && sessionId && sessionId !== activeSessionId) {
            // Commit the session before the SDK processes automatic tool follow-ups.
            flushSync(() => setActiveSessionId(sessionId))
          }
          return response
        },
      }),
    [activeSessionId]
  )
  useControls(
    () => ({
      Live2D: folder({
        motionName: {
          label: "动作名称",
          value: motions.keys().next().value,
          options: Array.from(motions.keys()),
        },
        播放动作: button((get) => {
          void stageRef.current
            ?.playMotion(get("Live2D.motionName"))
            .catch(console.error)
        }),
      }),
    }),
    [motions]
  )

  const [input, setInput] = useState("")
  const {
    messages,
    sendMessage,
    status,
    stop,
    regenerate,
    setMessages,
    error,
    clearError,
    addToolOutput,
  } = useChat({
    transport,
    onData(part) {
      if (part.type === "data-audio") {
        tts.play(part.data)
      }
      // audio-end closes synthesis; queued browser audio must finish playing.
    },
    onError() {
      tts.clean()
    },
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls,
    async onToolCall({ toolCall }) {
      if (toolCall.toolName !== "live2d_motion") {
        return
      }

      try {
        const input = toolCall.input
        if (
          typeof input !== "object" ||
          input === null ||
          !("name" in input) ||
          typeof input.name !== "string"
        ) {
          throw new Error("Live2D 动作参数缺少 name")
        }

        const stage = stageRef.current
        if (!stage) {
          throw new Error("角色展示尚未就绪")
        }
        const output = await stage.playMotion(input.name)
        // SDK 在处理工具回调时等待本函数，结果写入不能在这里 await。
        void addToolOutput({
          tool: "live2d_motion",
          toolCallId: toolCall.toolCallId,
          output,
        })
      } catch (cause) {
        void addToolOutput({
          tool: "live2d_motion",
          toolCallId: toolCall.toolCallId,
          state: "output-error",
          errorText:
            cause instanceof Error ? cause.message : "Live2D 动作播放失败",
        })
      }
    },
  })
  const busy = status === "submitted" || status === "streaming"

  const [{ enableTts }] = useControls(
    "TTS",
    () => ({
      enableTts: {
        label: "朗读",
        value: false,
        transient: false,
        disabled: busy,
        onChange: (_value: boolean, _path, { initial }) => {
          if (initial) {
            return
          }
          tts.clean()
        },
      },
    }),
    [busy]
  )

  const handleSend = async (text: string) => {
    if (busy || !text.trim()) {
      return
    }
    try {
      if (enableTts) {
        await tts.prepare()
      } else {
        tts.clean()
      }
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "音频播放初始化失败")
      return
    }
    clearError()
    void sendMessage({ text: text.trim() }, { body: { enableTts } })
    setInput("")
  }

  const handleNewChat = () => {
    if (busy) {
      return
    }
    setActiveSessionId(undefined)
    tts.clean()
    setMessages([])
    clearError()
    setInput("")
  }

  return (
    <main className="flex h-svh w-full flex-col overflow-hidden bg-background text-foreground">
      <header className="flex h-16 shrink-0 items-center justify-between border-b bg-primary px-5 text-white sm:px-6">
        <div className="flex items-center gap-2 font-semibold">
          <SparklesIcon className="size-5" />
          HoloCubic <span className="font-normal">Chat</span>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            className="hover:bg-black/10 hover:text-inherit focus-visible:ring-current dark:hover:bg-white/10"
            disabled={busy || !messages.length}
            onClick={handleNewChat}
          >
            <SquarePenIcon className="size-4" />
            新对话
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="hover:bg-black/10 hover:text-inherit focus-visible:ring-current dark:hover:bg-white/10"
            aria-label="切换深色 / 浅色模式"
            title="切换深色 / 浅色模式"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          >
            {theme === "dark" ? (
              <SunIcon className="size-4" />
            ) : (
              <MoonIcon className="size-4" />
            )}
          </Button>
        </div>
      </header>
      {isDev ? <StoryBook mode="floating" /> : <Leva hidden />}
      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[14rem_minmax(0,1fr)_17rem] xl:grid-cols-[16rem_minmax(0,1fr)_21rem]">
        <Contacts
          characterName={characterName}
          visible={panel === "contacts"}
          onOpenChat={() => setPanel("chat")}
        />
        <section
          aria-labelledby="chat-heading"
          className={`${panel === "chat" ? "flex" : "hidden"} min-h-0 min-w-0 flex-col overflow-hidden lg:flex`}
        >
          <div className="shrink-0 border-b">
            <div className="flex h-14 items-center gap-2 px-4 lg:h-17">
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="打开联系人"
                className="lg:hidden"
                onClick={() => setPanel("contacts")}
              >
                <ArrowLeftIcon />
              </Button>
              <h2
                id="chat-heading"
                className="min-w-0 flex-1 truncate font-semibold"
              >
                {characterName}
              </h2>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="查看角色"
                className="lg:hidden"
                onClick={() => setPanel("stage")}
              >
                <ScanFaceIcon />
              </Button>
            </div>
          </div>
          <Chat
            characterId={characterId}
            messages={messages}
            status={status}
            error={error}
            input={input}
            onInputChange={setInput}
            onSend={handleSend}
            onStop={() => {
              tts.clean()
              void stop()
            }}
            onRegenerate={async () => {
              if (busy) {
                return
              }
              try {
                if (enableTts) {
                  await tts.prepare()
                } else {
                  tts.clean()
                }
                void regenerate({ body: { enableTts } })
              } catch (cause) {
                toast.error(
                  cause instanceof Error ? cause.message : "音频播放初始化失败"
                )
              }
            }}
          />
        </section>
        <CharacterStage
          ref={stageRef}
          live2dUrl={modelUrl}
          visible={panel === "stage"}
          onOpenChat={() => setPanel("chat")}
        />
      </div>
    </main>
  )
}

export default App
