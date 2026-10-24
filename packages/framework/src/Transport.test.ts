import { assert, describe, it } from "@effect/vitest"
import { Effect, Exit, Layer, Schema } from "effect"
import { asSomeone, atNow, Infrastructure } from "../test/support.ts"
import * as Action from "./Action.ts"
import * as Handler from "./Handler.ts"
import { Outbox } from "./Outbox.ts"
import { OutboxRepo } from "./OutboxRepo.ts"
import * as Transport from "./Transport.ts"

const Echo = Action.query("Echo", {
  description: "Returns its input.",
  input: { text: Schema.String },
  success: Schema.String,
  error: Schema.Never
})

const echo = Handler.make(Echo, (input) => Effect.succeed(input.text))

const TestLayer = Outbox.withoutDeliveries.pipe(Layer.provide(OutboxRepo.layer), Layer.provideMerge(Infrastructure))

describe("Transport.tool", () => {
  it.effect("refuses to run a handler for a call that reached it without a signed-in actor", () =>
    Effect.gen(function* () {
      yield* atNow
      const tool = yield* Transport.tool(echo)

      const exit = yield* tool({ text: "hello" }).pipe(Effect.exit)

      assert.isTrue(Exit.hasDies(exit))
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("runs the handler as the signed-in actor", () =>
    Effect.gen(function* () {
      yield* atNow
      const tool = yield* Transport.tool(echo)

      assert.strictEqual(yield* asSomeone(tool({ text: "hello" })), "hello")
    }).pipe(Effect.provide(TestLayer))
  )
})
