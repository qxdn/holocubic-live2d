import { useState } from "react"
import { ArrowLeftIcon, SearchIcon, UserRoundIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

type ContactsProps = {
  characterName: string
  visible: boolean
  onOpenChat: () => void
}

/** Displays the current character as a contact while the character list is unavailable. */
export const Contacts = ({
  characterName,
  visible,
  onOpenChat,
}: ContactsProps) => {
  const [search, setSearch] = useState("")

  return (
    <aside
      aria-labelledby="contacts-heading"
      className={`${visible ? "flex" : "hidden"} min-h-0 flex-col overflow-y-auto bg-muted/30 p-4 lg:flex lg:border-r`}
    >
      <div className="mb-4 flex h-9 items-center justify-between">
        <h2 id="contacts-heading" className="font-semibold">
          联系人
        </h2>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="返回聊天"
          className="lg:hidden"
          onClick={onOpenChat}
        >
          <ArrowLeftIcon />
        </Button>
      </div>
      <div className="relative">
        <SearchIcon
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          type="search"
          aria-label="搜索联系人"
          placeholder="搜索联系人"
          className="bg-background pl-9"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>
      {characterName.includes(search.trim()) ? (
        <button
          type="button"
          aria-current="true"
          className="mt-4 flex w-full items-center gap-3 rounded-lg border border-primary/60 bg-primary/20 p-3 text-left text-sm font-medium focus-visible:outline-2 focus-visible:outline-ring"
          onClick={onOpenChat}
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
            <UserRoundIcon aria-hidden="true" className="size-4" />
          </span>
          {characterName}
        </button>
      ) : (
        <p className="mt-4 text-sm text-muted-foreground" role="status">
          没有匹配的联系人
        </p>
      )}
    </aside>
  )
}
