import { Effect } from "effect"
import type { Migrations } from "@sth-life/framework/Database.ts"
import { fundings, holds, keepInStep, setup as budget } from "../domains/budget/migrations.ts"
import { identity } from "@sth-life/framework/identity/migrations.ts"

export const migrations: Migrations = {
  "2026102702_wish_farm_setup": Effect.andThen(identity, budget),
  "2026102703_budget_keep_in_step": keepInStep,
  "2026102904_budget_fundings": fundings,
  "2026103101_budget_holds": holds
}
