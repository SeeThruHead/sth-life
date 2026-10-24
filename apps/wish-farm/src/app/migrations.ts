import { Effect } from "effect"
import type { Migrations } from "@sth-life/framework/Database.ts"
import { setup as budget } from "../domains/budget/migrations.ts"
import { setup as identity } from "../domains/identity/migrations.ts"

export const migrations: Migrations = { "2026102702_wish_farm_setup": Effect.andThen(identity, budget) }
