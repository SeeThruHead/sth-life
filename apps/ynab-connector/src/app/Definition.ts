import { Config, Effect, Layer, Option } from "effect"
import { HttpRouter, HttpServerResponse } from "effect/http"
import { BudgetApi } from "@sth-life/budget-contract/Budget.ts"
import * as Internal from "@sth-life/framework/Internal.ts"
import { TimeTravel } from "@sth-life/framework/TimeTravel.ts"
import { Vault } from "@sth-life/framework/Vault.ts"
import * as App from "@sth-life/platform/App.ts"
import { YnabClient } from "@sth-life/ynab/YnabClient.ts"
import * as YnabFixtures from "@sth-life/ynab/YnabFixtures.ts"
import { CommandRepo } from "../domains/commands/CommandRepo.ts"
import { Commands } from "../domains/commands/Commands.ts"
import { ConnectionRepo } from "../domains/connections/ConnectionRepo.ts"
import { Connections } from "../domains/connections/Connections.ts"
import { BudgetHandlers } from "../features/budget/handlers.ts"
import { migrations } from "./migrations.ts"

export const version = "0.1.0"

const real = Layer.unwrap(
  Effect.gen(function* () {
    const travelling = yield* Effect.serviceOption(TimeTravel)

    if (Option.isNone(travelling)) return YnabClient.layer
    const answers = yield* Config.String("WRITE_ANSWERS")

    return YnabClient.layer.pipe(Layer.provide(YnabFixtures.readOnly(answers)))
  })
)

export const client = Layer.unwrap(
  Effect.map(Config.option(Config.String("FIXTURES")), (folder) =>
    Option.match(folder, {
      onNone: () => real,
      onSome: (path) => YnabClient.layer.pipe(Layer.provide(YnabFixtures.http(path)))
    })
  )
)

export const domainsWith = <E, R>(ynab: Layer.Layer<YnabClient, E, R>) =>
  Layer.mergeAll(Connections.layerNoDeps, Commands.layerNoDeps).pipe(
    Layer.provide([ConnectionRepo.layer, CommandRepo.layer, Vault.fromConfig("TOKEN_KEY")]),
    Layer.provideMerge(ynab)
  )

const health = HttpRouter.add("GET", "/healthz", HttpServerResponse.text("ok"))

export const routesWith = <E, R>(ynab: Layer.Layer<YnabClient, E, R>) =>
  Layer.mergeAll(Internal.serve(BudgetApi, BudgetHandlers), health).pipe(Layer.provide(domainsWith(ynab)))

export const definition = App.make({
  name: "ynab",
  version,
  migrations,
  layer: HttpRouter.serve(routesWith(client), { disableLogger: true })
})
