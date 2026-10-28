import { assert, describe, it } from "@effect/vitest"
import { ConfigProvider, Effect, Layer } from "effect"
import { HttpClient, HttpClientResponse } from "effect/http"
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

describe("the ynab unit", () => {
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
