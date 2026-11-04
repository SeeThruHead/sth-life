import { Effect, Layer } from "effect"
import { Toolkit } from "effect/ai"
import { TokenHandlers } from "@sth-life/framework/account/handlers.ts"
import { AdminHandlers, AdminToolHandlers } from "@sth-life/framework/AdminBackup.ts"
import { AdminTools } from "@sth-life/framework/AdminBackupContract.ts"
import * as Life from "@sth-life/framework/Life.ts"
import { deliverer } from "@sth-life/framework/Outbox.ts"
import * as App from "@sth-life/platform/App.ts"
import { Catalogue } from "../domains/catalogue/Catalogue.ts"
import { Dashboards } from "../domains/dashboards/Dashboards.ts"
import { Notifications } from "../domains/notifications/Notifications.ts"
import { Progress } from "../domains/progress/Progress.ts"
import { ProgressRepo } from "../domains/progress/ProgressRepo.ts"
import { Settings } from "../domains/settings/Settings.ts"
import { Tracking } from "../domains/tracking/Tracking.ts"
import { ProfileTools } from "../features/account/contract.ts"
import { ProfileHandlers, ProfileToolHandlers } from "../features/account/handlers.ts"
import { BackupTools } from "../features/backup/contract.ts"
import { BackupHandlers, BackupToolHandlers } from "../features/backup/handlers.ts"
import { DashboardsTools } from "../features/dashboards/contract.ts"
import { DashboardsHandlers, DashboardsToolHandlers } from "../features/dashboards/handlers.ts"
import { HabitsTools } from "../features/habits/contract.ts"
import { HabitsHandlers, HabitsToolHandlers } from "../features/habits/handlers.ts"
import { LogTools } from "../features/log/contract.ts"
import { LogHandlers, LogToolHandlers } from "../features/log/handlers.ts"
import { NotificationsTools } from "../features/notifications/contract.ts"
import { NotificationsHandlers, NotificationsToolHandlers } from "../features/notifications/handlers.ts"
import { ProgressTools } from "../features/progress/contract.ts"
import { RewardsTools } from "../features/rewards/contract.ts"
import { RewardsHandlers, RewardsToolHandlers } from "../features/rewards/handlers.ts"
import { ProgressHandlers, ProgressToolHandlers } from "../features/progress/handlers.ts"
import { scheduledWeekScores } from "../features/progress/weekScores.ts"
import { Api } from "./Api.ts"
import { schema } from "@sth-life/habits-domain/LiveSchema.ts"
import { migrations } from "./migrations.ts"
import * as Reminders from "./Reminders.ts"
import { ReminderSignal } from "./Reminders.ts"

export const version = "0.1.0"

const seedingDashboards = Life.welcome(
  Effect.map(Dashboards, (dashboards) => (userId) => Effect.asVoid(dashboards.seedDefaults(userId)))
).pipe(Layer.provideMerge(Dashboards.layer))

const domains = Layer.mergeAll(
  ReminderSignal.layer,
  Catalogue.layer,
  Tracking.layer,
  Notifications.layer,
  Settings.layer,
  Progress.layer.pipe(Layer.provide(ProgressRepo.layer)),
  seedingDashboards
)

const delivering = Effect.gen(function* () {
  const notifications = yield* Notifications
  const reminders = yield* ReminderSignal

  return [
    deliverer(Notifications.push, notifications.deliver),
    deliverer(Settings.remindersChanged, () => reminders.wake)
  ]
})

export const declaration = {
  name: "habits",
  version,
  migrations,
  live: schema,
  api: Api,
  handlers: Layer.mergeAll(
    ProfileHandlers,
    TokenHandlers,
    AdminHandlers,
    BackupHandlers,
    DashboardsHandlers,
    HabitsHandlers,
    LogHandlers,
    NotificationsHandlers,
    ProgressHandlers,
    RewardsHandlers
  ),
  tools: Toolkit.merge(
    ProfileTools,
    AdminTools,
    BackupTools,
    DashboardsTools,
    HabitsTools,
    LogTools,
    NotificationsTools,
    ProgressTools,
    RewardsTools
  ),
  toolHandlers: Layer.mergeAll(
    ProfileToolHandlers,
    AdminToolHandlers,
    BackupToolHandlers,
    DashboardsToolHandlers,
    HabitsToolHandlers,
    LogToolHandlers,
    NotificationsToolHandlers,
    ProgressToolHandlers,
    RewardsToolHandlers
  ),
  domains,
  deliverers: delivering,
  jobs: Layer.mergeAll(Reminders.worker, scheduledWeekScores),
  newUserPreferences: Settings.newUserPreferences
}

export const definition = App.make(Life.app(declaration))
