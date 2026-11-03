import { Effect, Layer, Random } from "effect"
import { SecureRandom } from "effect/crypto"

const fromRandom = Effect.gen(function* () {
  const random = yield* Random.Random

  return SecureRandom.make((size) =>
    Uint8Array.from({ length: size }, () => Math.floor(random.nextDoubleUnsafe() * 256))
  )
})

export const layer = (seed: string): Layer.Layer<SecureRandom.SecureRandom> =>
  Layer.effect(SecureRandom.SecureRandom, fromRandom.pipe(Random.withSeed(seed)))
