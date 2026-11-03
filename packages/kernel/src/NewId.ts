import { Effect, Schema } from "effect"
import { SecureRandom } from "effect/crypto"

export const newId = Effect.fnUntraced(function* <A>(schema: Schema.Codec<A, string>) {
  const random = yield* SecureRandom.SecureRandom
  const value = yield* random.uuidV7()

  return yield* Schema.decodeEffect(schema)(value).pipe(Effect.orDie)
})
