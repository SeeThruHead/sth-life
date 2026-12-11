import { Schema, SchemaTransformation } from "effect"

export const Keys = Schema.Record(Schema.String, Schema.Array(Schema.String))

export type Keys = typeof Keys.Type

export type Command = {
  readonly id: string
  readonly title: string
  readonly group: string
  readonly keys: ReadonlyArray<string>
  readonly inFields?: boolean
}

export type Bound = { readonly command: Command; readonly keys: ReadonlyArray<string> }

export type Pressed = {
  readonly key: string
  readonly ctrlKey: boolean
  readonly metaKey: boolean
  readonly altKey: boolean
  readonly shiftKey: boolean
}

type Chord = {
  readonly key: string
  readonly ctrl: boolean
  readonly meta: boolean
  readonly mod: boolean
  readonly alt: boolean
  readonly shift: boolean
}

export type Step =
  | { readonly _tag: "Ignored" }
  | { readonly _tag: "Waiting"; readonly pending: ReadonlyArray<string> }
  | { readonly _tag: "Cancelled" }
  | { readonly _tag: "Ran"; readonly command: string }

export type Hint = { readonly key: string; readonly title: string }

export type Conflict = { readonly keys: string; readonly commands: ReadonlyArray<string> }

const modifiers = new Set(["Control", "Meta", "Alt", "Shift"])

const named = (key: string): string => (key === " " ? "Space" : key)

const keyOf = (key: string): string => (key.length === 1 ? named(key.toLowerCase()) : key)

const isLetter = (key: string): boolean => /^[a-z]$/i.test(key)

export const chordOf = (pressed: Pressed): string | undefined => {
  if (modifiers.has(pressed.key)) return undefined
  const key = keyOf(pressed.key)
  const shift = pressed.shiftKey && (isLetter(pressed.key) || pressed.key.length > 1)

  return [
    ...(pressed.ctrlKey ? ["Ctrl"] : []),
    ...(pressed.altKey ? ["Alt"] : []),
    ...(shift ? ["Shift"] : []),
    ...(pressed.metaKey ? ["Meta"] : []),
    key
  ].join("+")
}

const parsed = (chord: string): Chord => {
  const parts = chord.split("+")
  const has = (name: string) => parts.slice(0, -1).includes(name)

  return {
    key: keyOf(parts.slice(-1).join("")),
    ctrl: has("Ctrl"),
    meta: has("Meta"),
    mod: has("Mod"),
    alt: has("Alt"),
    shift: has("Shift")
  }
}

const modded = (wanted: Chord, given: Chord): boolean => {
  if (!wanted.mod) return wanted.ctrl === given.ctrl && wanted.meta === given.meta

  return given.ctrl !== given.meta
}

const sameChord = (wanted: string, given: string): boolean => {
  const want = parsed(wanted)
  const have = parsed(given)

  if (want.key !== have.key) return false

  if (want.alt !== have.alt) return false

  if (want.shift !== have.shift) return false

  return modded(want, have)
}

export const sequenceOf = (keys: string): ReadonlyArray<string> => keys.split(" ").filter((part) => part !== "")

const chordAt = (sequence: ReadonlyArray<string>, index: number, chord: string): boolean =>
  sequence.slice(index, index + 1).some((have) => sameChord(have, chord))

const startsWith = (sequence: ReadonlyArray<string>, prefix: ReadonlyArray<string>): boolean => {
  if (prefix.length > sequence.length) return false

  return prefix.every((chord, index) => chordAt(sequence, index, chord))
}

export const bound = (commands: ReadonlyArray<Command>, overrides: Keys): ReadonlyArray<Bound> =>
  commands.map((command) => ({ command, keys: overrides[command.id] ?? command.keys }))

const commanded = (chord: string): boolean => {
  const found = parsed(chord)

  return found.ctrl || found.meta || found.mod || found.alt
}

const usable = (entry: Bound, keys: string, typing: boolean): boolean => {
  if (!typing) return true

  if (entry.command.inFields === true) return true

  return sequenceOf(keys).slice(0, 1).some(commanded)
}

const reachable = (bindings: ReadonlyArray<Bound>, typing: boolean, sofar: ReadonlyArray<string>) =>
  bindings.flatMap((entry) =>
    entry.keys
      .filter((keys) => usable(entry, keys, typing))
      .map((keys) => ({ command: entry.command, sequence: sequenceOf(keys) }))
      .filter((candidate) => startsWith(candidate.sequence, sofar))
  )

const settled = (pending: ReadonlyArray<string>): Step =>
  pending.length === 0 ? { _tag: "Ignored" } : { _tag: "Cancelled" }

export const step = (
  bindings: ReadonlyArray<Bound>,
  pending: ReadonlyArray<string>,
  pressed: Pressed,
  typing: boolean
): Step => {
  const chord = chordOf(pressed)

  if (chord === undefined) return pending.length === 0 ? { _tag: "Ignored" } : { _tag: "Waiting", pending }

  if (pending.length > 0 && chord === "Escape") return { _tag: "Cancelled" }
  const sofar = [...pending, chord]
  const candidates = reachable(bindings, typing && pending.length === 0, sofar)
  const done = candidates.find((candidate) => candidate.sequence.length === sofar.length)

  if (done !== undefined) return { _tag: "Ran", command: done.command.id }

  if (candidates.length === 0) return settled(pending)

  return { _tag: "Waiting", pending: sofar }
}

const soleTitle = (
  leading: ReadonlyArray<{ readonly command: Command; readonly sequence: ReadonlyArray<string> }>,
  depth: number
): ReadonlyArray<string> =>
  leading.length === 1
    ? leading.filter((candidate) => candidate.sequence.length === depth).map((candidate) => candidate.command.title)
    : []

export const hints = (bindings: ReadonlyArray<Bound>, pending: ReadonlyArray<string>): ReadonlyArray<Hint> => {
  const next = reachable(bindings, false, pending).filter((candidate) => candidate.sequence.length > pending.length)
  const keys = [...new Set(next.flatMap((candidate) => candidate.sequence.slice(pending.length, pending.length + 1)))]

  return keys.map((key) => {
    const leading = next.filter((candidate) => candidate.sequence[pending.length] === key)

    return { key, title: soleTitle(leading, pending.length + 1)[0] ?? `${leading.length} more` }
  })
}

const pairs = <A>(items: ReadonlyArray<A>): ReadonlyArray<readonly [A, A]> =>
  items.flatMap((first, index) => items.slice(index + 1).map((second) => [first, second] as const))

const shadows = (first: ReadonlyArray<string>, second: ReadonlyArray<string>): boolean =>
  startsWith(first, second) || startsWith(second, first)

export const conflicts = (bindings: ReadonlyArray<Bound>): ReadonlyArray<Conflict> =>
  pairs(
    bindings.flatMap((entry) => entry.keys.map((keys) => ({ id: entry.command.id, keys, sequence: sequenceOf(keys) })))
  )
    .filter(([first, second]) => first.id !== second.id && shadows(first.sequence, second.sequence))
    .map(([first, second]) => ({
      keys: first.sequence.length <= second.sequence.length ? first.keys : second.keys,
      commands: [first.id, second.id]
    }))

const keyNames: Readonly<Record<string, string>> = {
  ArrowDown: "↓",
  ArrowUp: "↑",
  ArrowLeft: "←",
  ArrowRight: "→",
  Escape: "Esc"
}

const macOrder = ["Ctrl", "Alt", "Shift", "Meta", "Mod"]

const pcOrder = ["Ctrl", "Mod", "Meta", "Alt", "Shift"]

const symbols: Readonly<Record<string, string>> = { Mod: "⌘", Meta: "⌘", Ctrl: "⌃", Alt: "⌥", Shift: "⇧" }

const modifierShown = (part: string, mac: boolean): string => {
  if (mac) return symbols[part] ?? part

  return part === "Mod" ? "Ctrl" : part
}

const shown = (chord: string, mac: boolean): string => {
  const parts = chord.split("+")
  const key = parts.slice(-1).join("")
  const label = key.length === 1 ? key.toUpperCase() : (keyNames[key] ?? key)

  const mods = parts
    .slice(0, -1)
    .toSorted((first, second) => (mac ? macOrder : pcOrder).indexOf(first) - (mac ? macOrder : pcOrder).indexOf(second))
    .map((part) => modifierShown(part, mac))

  return mac ? [...mods, label].join("") : [...mods, label].join("+")
}

export const describe = (keys: string, mac: boolean): string =>
  sequenceOf(keys)
    .map((chord) => shown(chord, mac))
    .join(" ")

const chordPattern = /^((Ctrl|Alt|Shift|Meta|Mod)\+)*([^\s+]|[A-Z][A-Za-z0-9]+)$/

export const bindingsIn = (text: string): ReadonlyArray<string> =>
  text
    .split(",")
    .map((part) => sequenceOf(part).join(" "))
    .filter((part) => part !== "")

const readable = (text: string): boolean =>
  bindingsIn(text).every((binding) => sequenceOf(binding).every((chord) => chordPattern.test(chord)))

export const KeysInput = Schema.Trim.check(
  Schema.makeFilter(readable, { message: "Write keys like Mod+z or Ctrl+a g w, with a comma between each" })
).pipe(
  Schema.decodeTo(
    Schema.Array(Schema.String),
    SchemaTransformation.transform({ decode: bindingsIn, encode: (keys) => keys.join(", ") })
  )
)
