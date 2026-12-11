import { assert, describe, it } from "@effect/vitest"
import { ConfigProvider, Effect, Layer, Option, Schema } from "effect"
import { HttpClient, HttpClientResponse, HttpRouter } from "effect/http"
import * as Action from "./Action.ts"
import * as Internal from "./Internal.ts"

const Echo = Action.procedure("Echo", { payload: { text: Schema.String }, success: Schema.String })
const Api = Action.procedures(Echo)

const handlers = Api.toLayer({ Echo: ({ text }) => Effect.succeed(`heard ${text}`) })

const environment = (entries: Record<string, string>) => ConfigProvider.layer(ConfigProvider.fromUnknown(entries))

const served = Internal.serve(Api, handlers).pipe(Layer.provide(environment({ SUITE_INTERNAL_KEY: "s3cret" })))

const throughHandler = (handler: (request: Request) => Promise<Response>) =>
  Layer.succeed(HttpClient.HttpClient)(
    HttpClient.make((request, url) =>
      Effect.promise(async () => {
        const body = request.body._tag === "Uint8Array" ? new TextDecoder().decode(request.body.body) : null
        const answer = await handler(new Request(url, { method: request.method, headers: request.headers, body }))

        return HttpClientResponse.fromWeb(request, answer)
      })
    )
  )

const call = (key: string, peers: string, text: string) =>
  Effect.acquireUseRelease(
    Effect.sync(() => HttpRouter.toWebHandler(served, { disableLogger: true })),
    ({ handler }) =>
      Effect.gen(function* () {
        const client = yield* Internal.client("ynab", Api)

        return yield* client.Echo({ text })
      }).pipe(
        Effect.scoped,
        Effect.provide([throughHandler(handler), environment({ SUITE_INTERNAL_KEY: key, SUITE_PEERS: peers })])
      ),
    ({ dispose }) => Effect.promise(dispose)
  )

describe("calls between units", () => {
  it.effect("a unit with the suite's key reaches a peer's internal path; without it the call is refused", () =>
    Effect.gen(function* () {
      const answer = yield* call("s3cret", "ynab=http://ynab.test, wish-farm=http://wf.test", "hi")
      assert.strictEqual(answer, "heard hi")
      assert.isTrue((yield* Effect.exit(call("guess", "ynab=http://ynab.test", "hi")))._tag === "Failure")
    })
  )

  it.effect("a unit started without a suite key refuses every internal call", () =>
    Effect.gen(function* () {
      const keyless = Internal.serve(Api, handlers).pipe(Layer.provide(environment({})))
      const { handler, dispose } = HttpRouter.toWebHandler(keyless, { disableLogger: true })
      yield* Effect.addFinalizer(() => Effect.promise(dispose))

      const status = yield* Effect.promise(() =>
        handler(
          new Request("http://ynab.test/internal/rpc", { method: "POST", headers: { "x-suite-key": "" }, body: "" })
        ).then((response) => response.status)
      )

      assert.strictEqual(status, 401)
    }).pipe(Effect.scoped)
  )

  it.effect("a peer the runner didn't name can't be called", () =>
    Effect.gen(function* () {
      const missing = yield* Effect.flip(call("s3cret", "wish-farm=http://wf.test", "hi"))

      assert.strictEqual(missing.message, "ynab isn't running in this suite")
    })
  )

  it.effect("names the units running alongside this one", () =>
    Effect.gen(function* () {
      const running = yield* Internal.running.pipe(
        Effect.provide(
          ConfigProvider.layer(ConfigProvider.fromUnknown({ SUITE_PEERS: "ynab=http://y.test,habits=http://h.test" }))
        )
      )

      assert.deepStrictEqual([...running], ["ynab", "habits"])
    })
  )

  it("reads the runner's list of peers", () => {
    assert.deepStrictEqual(
      [...Internal.peersOf(" ynab=http://127.0.0.1:3004 , wish-farm=http://127.0.0.1:3002,, bad, =http://x, habits= ")],
      [
        ["ynab", "http://127.0.0.1:3004"],
        ["wish-farm", "http://127.0.0.1:3002"]
      ]
    )
  })

  it("a Pocket ID person has one name everywhere; a password account's name says which app it's from", () => {
    assert.strictEqual(Internal.personOf("habits", "https://id.example/|abc"), "https://id.example/|abc")
    assert.strictEqual(Internal.personOf("wish-farm", "password|shane"), "wish-farm/password|shane")
    assert.isTrue(Internal.isShared(Internal.personOf("habits", "https://id.example/|abc")))
    assert.isFalse(Internal.isShared(Internal.personOf("wish-farm", "password|shane")))
    assert.deepStrictEqual(
      [
        Internal.subjectFor("wish-farm", Internal.personOf("habits", "https://id.example/|abc")),
        Internal.subjectFor("wish-farm", Internal.personOf("wish-farm", "password|shane")),
        Internal.subjectFor("wish-farm", Internal.personOf("habits", "password|shane"))
      ],
      [Option.some("https://id.example/|abc"), Option.some("password|shane"), Option.none()]
    )
  })
})
