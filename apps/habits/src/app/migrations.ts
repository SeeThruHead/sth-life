import { Effect } from "effect"
import type { Migrations } from "@sth-life/framework/Database.ts"
import { setup as identity } from "../domains/identity/migrations.ts"
import { setup as notifications } from "../domains/notifications/migrations.ts"

export const migrations: Migrations = { "2026102702_habits_setup": Effect.andThen(identity, notifications) }
