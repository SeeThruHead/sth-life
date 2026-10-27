import type { Data } from "../../app/model.ts"
import type { Props } from "./SettingsPage.ts"
import type { Model } from "./update.ts"

export const propsFrom = (data: Data, ui: Model, origin: string, demo = false): Props => ({
  demo,
  ui,
  preferences: data.profile.profile.preferences,
  tokens: data.profile.tokens,
  displayName: data.profile.profile.displayName,
  username: data.profile.profile.username,
  origin,
  budget: data.budget,
  allocation: data.plan.allocation
})
