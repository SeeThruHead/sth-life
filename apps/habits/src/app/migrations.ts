import { Effect } from "effect"
import type { Migrations } from "@sth-life/framework/Database.ts"
import { identity } from "@sth-life/framework/identity/migrations.ts"
import { setup as notifications } from "../domains/notifications/migrations.ts"
import { scoredWeeks } from "../domains/progress/migrations.ts"

export const migrations: Migrations = {
  "2026102702_habits_setup": Effect.andThen(identity, notifications),
  "2026102903_habits_scored_weeks": scoredWeeks
}
