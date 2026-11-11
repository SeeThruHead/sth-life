import { assert, describe, it } from "@effect/vitest"
import { Effect, Layer, Option, Ref } from "effect"
import { HttpClient, HttpClientResponse, HttpRouter } from "effect/http"
import { Actor } from "@sth-life/kernel/Actor.ts"
import { someone } from "../test/support.ts"
import * as TelemetryRoutes from "./TelemetryRoutes.ts"

type Forwarded = { readonly url: string; readonly contentType: string | undefined }

const collectorAnswering = (status: number, forwarded: Ref.Ref<ReadonlyArray<Forwarded>>) =>
  Layer.succeed(HttpClient.HttpClient)(
    HttpClient.make((request) =>
      Ref.update(forwarded, (all) => [...all, { url: request.url, contentType: request.headers["content-type"] }]).pipe(
        Effect.as(HttpClientResponse.fromWeb(request, new Response(null, { status })))
      )
    )
  )

const post = (routes: Layer.Layer<never, never, HttpRouter.HttpRouter>) =>
  Effect.acquireUseRelease(
    Effect.sync(() => HttpRouter.toWebHandler(routes, { disableLogger: true })),
    ({ handler }) =>
      Effect.promise(() =>
        handler(
          new Request(`http://app.test${TelemetryRoutes.path}`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: "{}"
          })
        ).then((response) => response.status)
      ),
    ({ dispose }) => Effect.promise(dispose)
  )

const signedIn = HttpRouter.middleware<{ provides: Actor }>()((effect) => Effect.provideService(effect, Actor, someone))

const routesWith = (collector: Option.Option<URL>, status: number, forwarded: Ref.Ref<ReadonlyArray<Forwarded>>) =>
  TelemetryRoutes.layer(collector).pipe(Layer.provide([collectorAnswering(status, forwarded), signedIn.layer]))

describe("TelemetryRoutes", () => {
  it.effect("relays a signed-in browser's traces to the collector, and says when there is none or it fails", () =>
    Effect.gen(function* () {
      const forwarded = yield* Ref.make<ReadonlyArray<Forwarded>>([])
      const collector = Option.some(new URL("http://collector.test:4318/"))

      const forwardedStatus = yield* post(routesWith(collector, 200, forwarded))
      assert.strictEqual(forwardedStatus, 202)
      const failedStatus = yield* post(routesWith(collector, 500, forwarded))
      assert.strictEqual(failedStatus, 502)
      const noCollectorStatus = yield* post(routesWith(Option.none(), 200, forwarded))
      assert.strictEqual(noCollectorStatus, 204)
      const forwardedBodies = yield* Ref.get(forwarded)
      assert.deepStrictEqual(forwardedBodies, [
        { url: "http://collector.test:4318/v1/traces", contentType: "application/json" },
        { url: "http://collector.test:4318/v1/traces", contentType: "application/json" }
      ])
    })
  )
})
