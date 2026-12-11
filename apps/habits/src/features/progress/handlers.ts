import * as Transport from "@sth-life/framework/Transport.ts"
import { ProgressApi, ProgressTools } from "./contract.ts"
import { Effect } from "effect"
import { Catalogue } from "../../domains/catalogue/Catalogue.ts"
import { Identity } from "@sth-life/framework/identity/Identity.ts"
import { isDueBy } from "@sth-life/habits-domain/settings/ReminderTimes.ts"
import { Notifications } from "../../domains/notifications/Notifications.ts"
import * as History from "@sth-life/habits-domain/progress/History.ts"
import { spaced } from "@sth-life/habits-domain/progress/Rules.ts"
import type { Rules } from "@sth-life/habits-domain/progress/Rules.ts"
import * as Score from "@sth-life/habits-domain/progress/Score.ts"
import * as Summary from "@sth-life/habits-domain/progress/Summary.ts"
import { Tracking } from "../../domains/tracking/Tracking.ts"
import * as Handler from "@sth-life/framework/Handler.ts"
import { Outbox } from "@sth-life/framework/Outbox.ts"
import { Actor } from "@sth-life/kernel/Actor.ts"
import { addDays, earliest } from "@sth-life/kernel/Day.ts"
import { GetProgress, SendReminder } from "./contract.ts"
import type { HabitProgress } from "./contract.ts"

type Reported = Rules & { readonly name: string }

const report =
  (history: History.History) =>
  (habit: Reported): HabitProgress => {
    const summary = Summary.of(habit, history)

    return {
      habitId: habit.id,
      name: habit.name,
      kind: habit.kind,
      trackedSince: habit.trackedSince,
      today: summary.today._tag,
      streak: summary.streak,
      doneThisWeek: summary.doneThisWeek,
      perWeek: habit.perWeek,
      score: Score.window(summary.values, Score.recentDays)
    }
  }

export const getProgress = Handler.make(
  GetProgress,
  Effect.fnUntraced(function* (input) {
    const actor = yield* Actor
    const catalogue = yield* Catalogue
    const identity = yield* Identity
    const tracking = yield* Tracking

    const activeHabits = yield* catalogue.listHabits(actor.userId, { includeArchived: false })
    const groups = yield* catalogue.listGroups(actor.userId)
    const all = spaced(activeHabits, groups)
    const habits = all.filter((habit) => input.habitId === undefined || habit.id === input.habitId)
    const today = yield* identity.today(actor.userId)

    const from = earliest(
      addDays(today, -(Score.recentDays - 1)),
      habits.map((habit) => habit.trackedSince)
    )

    const rows = yield* tracking.dayCounts(actor.userId, { from, to: today })
    const deferrals = yield* tracking.deferredDays(actor.userId, { from, to: today })

    return habits.map(report(History.make({ today, from, rows, deferrals })))
  })
)

const notSent = { sent: false, devices: 0, habits: [] }

export const sendReminder = Handler.make(
  SendReminder,
  Effect.fnUntraced(function* (input) {
    const actor = yield* Actor
    const catalogue = yield* Catalogue
    const identity = yield* Identity
    const tracking = yield* Tracking
    const notifications = yield* Notifications
    const outbox = yield* Outbox

    const day = input.forDay ?? (yield* identity.today(actor.userId))
    const first = yield* notifications.markReminderSent(actor.userId, input.slot, day)

    if (input.onlyOnce === true && !first) return notSent

    const activeHabits = yield* catalogue.listHabits(actor.userId, { includeArchived: false })
    const groups = yield* catalogue.listGroups(actor.userId)
    const habits = spaced(activeHabits, groups)

    const from = earliest(
      addDays(day, -(Score.recentDays - 1)),
      habits.map((habit) => habit.trackedSince)
    )

    const rows = yield* tracking.dayCounts(actor.userId, { from, to: day })
    const deferrals = yield* tracking.deferredDays(actor.userId, { from, to: day })
    const history = History.make({ today: day, from, rows, deferrals })

    const left = habits.filter((habit) => {
      const summary = Summary.of(habit, history)

      return isDueBy(habit.slot, input.slot) && Summary.isDue(summary) && !Summary.isDoneToday(summary)
    })

    if (left.length === 0) return notSent
    const devices = yield* notifications.devices(actor.userId)

    const notice = Notifications.notice(
      "Still to do today",
      left.map((habit) => habit.name).join(", "),
      Notifications.reminderTag(day, input.slot)
    )

    yield* Effect.forEach(devices, (device) => outbox.enqueue(Notifications.push, { deviceId: device.id, notice }), {
      discard: true
    })

    return { sent: devices.length > 0, devices: devices.length, habits: left.map((habit) => habit.name) }
  })
)

export const ProgressHandlers = ProgressApi.toLayer({
  GetProgress: getProgress.run,
  SendReminder: sendReminder.run
})

export const ProgressToolHandlers = ProgressTools.toLayer(
  Effect.all({
    GetProgress: Transport.tool(getProgress),
    SendReminder: Transport.tool(sendReminder)
  })
)
