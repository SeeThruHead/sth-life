import { assert, describe, it } from "@effect/vitest"
import { Clock, ConfigProvider, DateTime, Effect, Layer } from "effect"
import { HttpClient, HttpClientResponse } from "effect/http"
import { TimeTravel } from "@sth-life/framework/TimeTravel.ts"
import { YnabClient } from "@sth-life/ynab/YnabClient.ts"
import { client, definition } from "./Definition.ts"

const ynabSaysNo = Layer.succeed(HttpClient.HttpClient)(
  HttpClient.make((request) =>
    Effect.succeed(
      HttpClientResponse.fromWeb(
        request,
        new Response(JSON.stringify({ error: { detail: "Unauthorized" } }), { status: 401 })
      )
    )
  )
)

const plansWith = (settings: Record<string, string>) =>
  Effect.flatMap(YnabClient, (ynab) => ynab.plans("fixture")).pipe(
    Effect.provide(client.pipe(Layer.provide([ConfigProvider.layer(ConfigProvider.fromUnknown(settings)), ynabSaysNo])))
  )

const travelling = Layer.succeed(TimeTravel)(
  TimeTravel.of({
    clock: Clock.Clock.defaultValue(),
    realNow: DateTime.now,
    travel: () => Effect.void,
    afterEach: () => Effect.void
  })
)

const fixtures = new URL("../../../../packages/ynab/fixtures", import.meta.url).pathname

const draft = {
  account_id: "a",
  date: "2026-11-01",
  amount: -10000,
  category_id: "c",
  memo: "memo",
  frequency: "never" as const
}

const writeThenRead = Effect.gen(function* () {
  const ynab = yield* YnabClient
  const created = yield* ynab.createScheduled("token", "plan", draft)
  const read = yield* Effect.flip(ynab.plans("token"))

  return { created: created.id, read: read.message }
})

const whileTravelling = (settings: Record<string, string>) =>
  Effect.provide(
    writeThenRead,
    client.pipe(Layer.provide([ConfigProvider.layer(ConfigProvider.fromUnknown(settings)), ynabSaysNo, travelling]))
  )

describe("the ynab unit", () => {
  it.effect("while the suite is time travelling, reads reach YNAB and writes never do", () =>
    Effect.gen(function* () {
      const answered = yield* whileTravelling({ WRITE_ANSWERS: fixtures })

      const unset = yield* whileTravelling({}).pipe(
        Effect.catchTag("ConfigError", () => Effect.succeed("refuses to start"))
      )

      assert.deepStrictEqual(answered, {
        created: "fixture-scheduled",
        read: "YNAB refused the request (401): Unauthorized"
      })
      assert.strictEqual(unset, "refuses to start")
    })
  )

  it.effect("answers from captured fixtures when FIXTURES names them, and from YNAB otherwise", () =>
    Effect.gen(function* () {
      const plans = yield* plansWith({
        FIXTURES: new URL("../../../../packages/ynab/fixtures", import.meta.url).pathname
      })

      const live = yield* Effect.flip(plansWith({}))

      assert.isAbove(plans.length, 0)
      assert.strictEqual(live.message, "YNAB refused the request (401): Unauthorized")
      assert.strictEqual(definition.name, "ynab")
    })
  )
})
