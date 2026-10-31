export type Pressed = {
  readonly key: string
  readonly metaKey: boolean
  readonly ctrlKey: boolean
  readonly shiftKey: boolean
  readonly altKey: boolean
  readonly typing: boolean
}

export type Step = "undo" | "redo"

const commanded = (pressed: Pressed): boolean => {
  if (pressed.typing) return false
  if (pressed.altKey) return false

  return pressed.metaKey !== pressed.ctrlKey
}

export const stepOf = (pressed: Pressed): Step | undefined => {
  if (!commanded(pressed)) return undefined
  if (pressed.key.toLowerCase() === "y") return pressed.shiftKey ? undefined : "redo"
  if (pressed.key.toLowerCase() !== "z") return undefined

  return pressed.shiftKey ? "redo" : "undo"
}

export const typingTags: ReadonlySet<string> = new Set(["INPUT", "TEXTAREA", "SELECT"])
