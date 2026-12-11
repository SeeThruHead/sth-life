import { Option } from "effect"
import * as Keymap from "@sth-life/framework/Keymap.ts"
import type { Entry } from "@sth-life/framework/Palette.ts"
import { commands } from "../lib/keymap.ts"
import { matches } from "../lib/palette.ts"
import type { Model } from "./model.ts"

export const shownEntries = (model: Model): ReadonlyArray<Entry> => {
  if (model.palette === null) return []

  if (model.session._tag !== "Ready") return []
  const session = model.session

  const accounts = Option.match(session.data.budget, {
    onNone: () => [],
    onSome: (budget) =>
      budget.accounts.filter((account) => !account.closed).map((account) => ({ id: account.id, name: account.name }))
  })

  return matches(
    Keymap.bound(commands, session.data.profile.profile.preferences.keys),
    accounts,
    model.mac,
    model.palette.query
  )
}
