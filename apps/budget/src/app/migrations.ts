import type { Migrations } from "@sth-life/framework/Database.ts"
import { setup as identity } from "../domains/identity/migrations.ts"

export const migrations: Migrations = {
  "2026102702_budget_setup": identity
}
