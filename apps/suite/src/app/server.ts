import { BunRuntime, BunServices } from "@effect/platform-bun"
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

const suite = Effect.gen(function* () {
  const root = yield* clients

  return yield* Runner.fromEnvironment([
    Runner.app(App.optional(habits, "rewards", rewardsRemote), 3001, { CLIENT_DIR: `${root}/habits/dist/client` }),
    Runner.app(App.optional(wishFarm, "rewards", rewardsRemote), 3002, { CLIENT_DIR: `${root}/wish-farm/dist/client` }),
    Runner.app(budget, 3003, { CLIENT_DIR: `${root}/budget/dist/client` }),
    Runner.app(ynab, 3004),
    Runner.app(rewards, 3005)
  ])
})

suite.pipe(Effect.provide(BunServices.layer), BunRuntime.runMain)
