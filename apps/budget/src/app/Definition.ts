import { Effect, Layer } from "effect"
import { Toolkit } from "effect/ai"
import { AccountTools } from "@sth-life/framework/account/contract.ts"
import { AccountHandlers, AccountToolHandlers } from "@sth-life/framework/account/handlers.ts"
import { AdminHandlers, AdminToolHandlers } from "@sth-life/framework/AdminBackup.ts"
import { AdminTools } from "@sth-life/framework/AdminBackupContract.ts"
import * as Life from "@sth-life/framework/Life.ts"
import * as App from "@sth-life/platform/App.ts"
import { Api } from "./Api.ts"
import { schema } from "./LiveSchema.ts"
import { migrations } from "./migrations.ts"

export const version = "0.1.0"

export const declaration = {
  name: "budget",
  version,
  migrations,
  live: schema,
  api: Api,
  handlers: Layer.mergeAll(AccountHandlers, AdminHandlers),
  tools: Toolkit.merge(AccountTools, AdminTools),
  toolHandlers: Layer.mergeAll(AccountToolHandlers, AdminToolHandlers),
  domains: Layer.empty,
  deliverers: Effect.succeed([]),
  jobs: Layer.empty,
  newUserPreferences: Life.standardPreferences
}

export const definition = App.make(Life.app(declaration))
