import * as Progress from "../../lib/progress.ts"
import type { Data } from "../../app/model.ts"
import type * as Rewards from "@sth-life/rewards-slice/client/Slot.ts"
import type { Props } from "./HabitsPage.ts"
import type { Model } from "./update.ts"

export const rates = (data: Data): ReadonlyMap<string, number | null> => {
  const progress = Progress.progressFor(data.counts, data.catalogue)

  return new Map(
    data.catalogue.habits.map((habit) => [habit.id, Progress.windowScore(progress(habit).values, Progress.recentDays)])
  )
}

export const propsFrom = (data: Data, ui: Model, rewards: Rewards.Model): Props => ({
  ui,
  rewards,
  today: data.counts.today,
  look: data.profile.profile.preferences.appearance.look,
  categories: data.catalogue.categories,
  habits: data.catalogue.habits.filter((habit) => !habit.archived),
  groups: data.catalogue.groups,
  rates: rates(data)
})
