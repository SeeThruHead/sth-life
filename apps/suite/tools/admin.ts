import { BunRuntime, BunServices } from "@effect/platform-bun"
import { Effect } from "effect"
import { Command } from "effect/cli"
import { command, reported } from "@sth-life/platform/AdminCli.ts"
import { migrations as budget } from "budget/app/migrations.ts"
import { migrations as habits } from "habits/app/migrations.ts"
import { migrations as wishFarm } from "wish-farm/app/migrations.ts"

const apps = { habits, "wish-farm": wishFarm, budget }

reported(Command.run(command(apps), { version: "1" })).pipe(
  Effect.provide(BunServices.layer),
  BunRuntime.runMain({ disableErrorReporting: true })
)
