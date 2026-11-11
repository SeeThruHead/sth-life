import { Context, DateTime, Effect, Layer, Schema } from "effect"
import type { SecureRandom } from "effect/crypto"
import { EventId } from "@sth-life/kernel/Ids.ts"
import { newId } from "@sth-life/kernel/NewId.ts"
import { BusRepo } from "./BusRepo.ts"
import type { Topic } from "./Outbox.ts"

export class Publisher extends Context.Service<
  Publisher,
  {
    readonly publish: <Name extends string, A, I>(topic: Topic<Name, A, I>, payload: A) => Effect.Effect<void>
  }
>()("sth-life/framework/Publisher") {
  static readonly layer: Layer.Layer<Publisher, never, BusRepo | SecureRandom.SecureRandom> = Layer.effect(
    Publisher,
    Effect.gen(function* () {
      const repo = yield* BusRepo
      const context = yield* Effect.context<SecureRandom.SecureRandom>()

      const publish = Effect.fn("Publisher.publish")(function* <Name extends string, A, I>(
        topic: Topic<Name, A, I>,
        payload: A
      ) {
        const id = yield* newId(EventId)
        const json = yield* Schema.encodeEffect(Schema.fromJsonString(topic.payload))(payload).pipe(Effect.orDie)
        const now = yield* DateTime.now
        const at = DateTime.formatIso(now)

        yield* repo.enqueue({ id, topic: topic.name, payload: json, at })
      }, Effect.provideContext(context))

      return Publisher.of({ publish })
    })
  )
}
