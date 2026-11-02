import { Option } from "effect"
import type { Data } from "../../app/model.ts"
import type { Keyboard, Props } from "./SettingsPage.ts"
import * as Keymap from "@sth-life/framework/Keymap.ts"
import { commands } from "../../lib/keymap.ts"
import { copyPlaceOf } from "../../lib/budgets.ts"
import type { Model } from "./update.ts"

const titlesOf = (bindings: ReadonlyArray<Keymap.Bound>, ids: ReadonlyArray<string>): string =>
  bindings
    .filter((entry) => ids.includes(entry.command.id))
    .map((entry) => entry.command.title)
    .join(" and ")

const keyboardOf = (preferences: Data["profile"]["profile"]["preferences"], mac: boolean): Keyboard => {
  const bindings = Keymap.bound(commands, preferences.keys)

  return {
    mac,
    commands: bindings.map((entry) => ({
      id: entry.command.id,
      title: entry.command.title,
      group: entry.command.group,
      keys: entry.keys,
      shown: entry.keys.map((keys) => Keymap.describe(keys, mac)).join(", "),
      changed: Object.hasOwn(preferences.keys, entry.command.id)
    })),
    conflicts: Keymap.conflicts(bindings).map(
      (conflict) => `${Keymap.describe(conflict.keys, mac)} is used by ${titlesOf(bindings, conflict.commands)}`
    )
  }
}

export const propsFrom = (
  data: Data,
  ui: Model,
  origin: string,
  demo = false,
  travelling = false,
  mac = false
): Props => ({
  keyboard: keyboardOf(data.profile.profile.preferences, mac),
  demo,
  travelDay: travelling ? Option.getOrNull(Option.map(data.budget, (budget) => budget.today)) : null,
  ui,
  preferences: data.profile.profile.preferences,
  tokens: data.profile.tokens,
  displayName: data.profile.profile.displayName,
  username: data.profile.profile.username,
  origin,
  ynab: data.ynab,
  copyPlace: copyPlaceOf(data.ynab, data.budgets),
  budgetName: Option.getOrNull(Option.map(data.budget, (budget) => budget.name)),
  enteredCleared: Option.getOrNull(Option.map(data.budget, (budget) => budget.enteredCleared))
})
