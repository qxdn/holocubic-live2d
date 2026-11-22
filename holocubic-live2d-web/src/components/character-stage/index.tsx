import type { Ref } from "react"
import { ArrowLeftIcon } from "lucide-react"
import { Live2D } from "@/components/live2d"
import { Button } from "@/components/ui/button"

/** Lets chat request a named motion on the displayed character. */
export type CharacterStageHandle = {
  playMotion: (name: string) => Promise<boolean>
}

type CharacterStageProps = {
  live2dUrl: string
  visible: boolean
  onOpenChat: () => void
  ref?: Ref<CharacterStageHandle>
}

/** Displays the character in the desktop sidebar or the narrow-screen stage. */
export const CharacterStage = ({
  live2dUrl,
  visible,
  onOpenChat,
  ref,
}: CharacterStageProps) => (
  <aside
    aria-label="角色展示"
    className={`${visible ? "block" : "hidden"} relative min-h-0 overflow-hidden lg:block lg:border-l`}
  >
    <Live2D ref={ref} modelUrl={live2dUrl} />
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label="返回聊天"
      className="absolute top-4 left-4 lg:hidden"
      onClick={onOpenChat}
    >
      <ArrowLeftIcon />
    </Button>
  </aside>
)
