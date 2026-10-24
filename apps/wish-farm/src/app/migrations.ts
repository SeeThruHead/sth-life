import { migrations as identity } from "../domains/identity/migrations.ts"
import type { Migrations } from "@sth-life/framework/Database.ts"
import { migrations as framework } from "@sth-life/framework/migrations.ts"

export const migrations: Migrations = { ...framework, ...identity }
