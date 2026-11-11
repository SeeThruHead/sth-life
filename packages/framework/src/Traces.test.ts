import { assert, describe, it } from "@effect/vitest"
import { Effect, Tracer } from "effect"
import { Traces } from "./Traces.ts"

const insertUser = Effect.void.pipe(Effect.withSpan("IdentityRepo.insertUser"))

const identitySignUp = Effect.fn("Identity.signUp")(function* () {
  yield* Effect.annotateCurrentSpan({ "app.username": "shane" })
  yield* insertUser
})

const signUp = Effect.fn("Account.signUp")(function* () {
  yield* identitySignUp()
})

describe("Traces", () => {
  it.effect("records every span a flow makes as its path from the root, with its attributes", () =>
    Effect.gen(function* () {
      const traces = yield* Traces
      yield* signUp()

      const paths = yield* traces.paths
      assert.deepStrictEqual(paths, [
        "Account.signUp",
        "Account.signUp > Identity.signUp",
        "Account.signUp > Identity.signUp > IdentityRepo.insertUser"
      ])
      const attributes = yield* traces.attributesOf("Identity.signUp")
      assert.deepStrictEqual(attributes, { "app.username": "shane" })
      const nowhere = yield* traces.attributesOf("Nowhere")
      assert.deepStrictEqual(nowhere, {})
    }).pipe(Effect.provide(Traces.layer))
  )

  it.effect("a span continued from another process starts its own path", () =>
    Effect.gen(function* () {
      const traces = yield* Traces
      const browser = Tracer.externalSpan({ spanId: "b1", traceId: "t1" })

      yield* Effect.void.pipe(Effect.withSpan("Sync.Push", { parent: browser }))

      const paths = yield* traces.paths
      assert.deepStrictEqual(paths, ["Sync.Push"])
    }).pipe(Effect.provide(Traces.layer))
  )

  it.effect("starts empty and forgets what it recorded when cleared", () =>
    Effect.gen(function* () {
      const traces = yield* Traces
      const paths = yield* traces.paths
      assert.deepStrictEqual(paths, [])

      yield* signUp()
      yield* traces.clear
      yield* Effect.void.pipe(Effect.withSpan("Account.logIn"))

      const afterLogIn = yield* traces.paths
      assert.deepStrictEqual(afterLogIn, ["Account.logIn"])
    }).pipe(Effect.provide(Traces.layer))
  )
})
