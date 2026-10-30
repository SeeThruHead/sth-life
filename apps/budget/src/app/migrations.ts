import type { Migrations } from "@sth-life/framework/Database.ts"
import { identity } from "@sth-life/framework/identity/migrations.ts"
import { setup as ynab } from "../domains/ynab/migrations.ts"

export const migrations: Migrations = {
  "2026102702_budget_setup": identity,
  "2026103001_ynab_copy": ynab
}
