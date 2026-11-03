import { Effect, Schema } from "effect"
import { Digest, SecureRandom } from "effect/crypto"
import { Base64Url, Hex } from "effect/encoding"
import { Secret, SecretHash } from "./ApiToken.ts"

export const generate = Effect.gen(function* () {
  const random = yield* SecureRandom.SecureRandom
  const bytes = yield* random.randomBytes(32)

  return yield* Schema.decodeEffect(Secret)(Base64Url.encode(bytes)).pipe(Effect.orDie)
})

export const hash = Effect.fnUntraced(function* (secret: string) {
  const digests = yield* Digest.Digest
  const digest = yield* digests.digest(Digest.sha256, new TextEncoder().encode(secret))

  return yield* Schema.decodeEffect(SecretHash)(Hex.encode(digest)).pipe(Effect.orDie)
})
