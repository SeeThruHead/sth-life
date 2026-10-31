import { Option } from "effect"
import type { Data } from "../../app/model.ts"
import type { Props } from "./SettingsPage.ts"
import type { Model } from "./update.ts"

export const propsFrom = (data: Data, ui: Model, origin: string, demo = false, travelling = false): Props => ({
  demo,
  travelDay: travelling ? Option.getOrNull(Option.map(data.budget, (budget) => budget.today)) : null,
  ui,
  preferences: data.profile.profile.preferences,
  tokens: data.profile.tokens,
  displayName: data.profile.profile.displayName,
  username: data.profile.profile.username,
  origin,
  ynab: data.ynab
})
