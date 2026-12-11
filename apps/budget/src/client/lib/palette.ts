import { Option } from "effect"
import * as Keymap from "@sth-life/framework/Keymap.ts"
import { ranked } from "@sth-life/framework/Palette.ts"
import type { Entry } from "@sth-life/framework/Palette.ts"

export type Place = { readonly id: string; readonly name: string }

const unlisted = new Set(["palette"])

const listed = (entry: Keymap.Bound): boolean =>
  !unlisted.has(entry.command.id) && !entry.command.id.startsWith("item.") && !entry.command.id.startsWith("pane.")

export const entriesOf = (
  bindings: ReadonlyArray<Keymap.Bound>,
  accounts: ReadonlyArray<Place>,
  mac: boolean
): ReadonlyArray<Entry> => [
  ...bindings.filter(listed).map((entry) => ({
    id: `command:${entry.command.id}`,
    title: entry.command.title,
    group: entry.command.group,
    keys: entry.keys
      .slice(0, 1)
      .map((keys) => Keymap.describe(keys, mac))
      .join("")
  })),
  ...accounts.map((account) => ({
    id: `account:${account.id}`,
    title: `Open ${account.name}`,
    group: "Accounts",
    keys: ""
  }))
]

export type PaletteKey =
  | { readonly _tag: "Move"; readonly step: number }
  | { readonly _tag: "Choose" }
  | { readonly _tag: "Close" }

const downs = new Set(["ArrowDown", "Ctrl+j", "Ctrl+n"])
const ups = new Set(["ArrowUp", "Ctrl+k", "Ctrl+p"])

export const paletteKey = (key: string, ctrlKey: boolean): Option.Option<PaletteKey> => {
  const chord = ctrlKey ? `Ctrl+${key.toLowerCase()}` : key

  if (downs.has(chord)) return Option.some({ _tag: "Move", step: 1 })

  if (ups.has(chord)) return Option.some({ _tag: "Move", step: -1 })

  if (key === "Enter") return Option.some({ _tag: "Choose" })

  return key === "Escape" ? Option.some({ _tag: "Close" }) : Option.none()
}

export const matches = (
  bindings: ReadonlyArray<Keymap.Bound>,
  accounts: ReadonlyArray<Place>,
  mac: boolean,
  query: string
): ReadonlyArray<Entry> => ranked(entriesOf(bindings, accounts, mac), query)

export type HelpGroup = {
  readonly group: string
  readonly rows: ReadonlyArray<{ readonly title: string; readonly keys: string }>
}

export const helpGroups = (bindings: ReadonlyArray<Keymap.Bound>, mac: boolean): ReadonlyArray<HelpGroup> =>
  [...new Set(bindings.map((entry) => entry.command.group))].map((group) => ({
    group,
    rows: bindings
      .filter((entry) => entry.command.group === group)
      .map((entry) => ({
        title: entry.command.title,
        keys: entry.keys.map((keys) => Keymap.describe(keys, mac)).join(", ")
      }))
  }))
