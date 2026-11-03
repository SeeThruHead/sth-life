import { BunCrypto, BunRuntime, BunServices } from "@effect/platform-bun"
import { Config, Effect } from "effect"
import * as App from "@sth-life/platform/App.ts"
import * as Runner from "@sth-life/platform/Runner.ts"
import { remote as rewardsRemote } from "@sth-life/rewards-contract/Remote.ts"
import { definition as budget } from "budget/app/Definition.ts"
import { definition as habits } from "habits/app/Definition.ts"
import { definition as rewards } from "rewards/app/Definition.ts"
import { definition as wishFarm } from "wish-farm/app/Definition.ts"
import { definition as ynab } from "ynab-connector/app/Definition.ts"

const clients = Config.String("CLIENTS_DIR").pipe(Config.withDefault("/repo/apps"))

const portBase = Config.Port("PORT_BASE").pipe(Config.withDefault(3000))

const suite = Effect.gen(function* () {
  const root = yield* clients
  const base = yield* portBase

  return yield* Runner.fromEnvironment([
    Runner.app(App.optional(habits, "rewards", rewardsRemote), base + 1, {
      CLIENT_DIR: `${root}/habits/dist/client`
    }),
    Runner.app(App.optional(wishFarm, "rewards", rewardsRemote), base + 2, {
      CLIENT_DIR: `${root}/wish-farm/dist/client`
    }),
    Runner.app(budget, base + 3, { CLIENT_DIR: `${root}/budget/dist/client` }),
    Runner.app(ynab, base + 4),
    Runner.app(rewards, base + 5)
  ])
})

suite.pipe(Effect.provide([BunServices.layer, BunCrypto.layer]), BunRuntime.runMain)
