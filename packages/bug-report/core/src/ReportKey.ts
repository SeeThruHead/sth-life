import { Brand, Effect } from "effect"
import { Mac } from "effect/crypto"
import type { Digest } from "./Fake.ts"

export type ReportKey = Mac.Key & Brand.Brand<"ReportKey">

const reportKey = Brand.nominal<ReportKey>()

export const make: Effect.Effect<ReportKey, never, Mac.Mac> = Effect.gen(function* () {
  const mac = yield* Mac.Mac
  const key = yield* mac.generateKey(Mac.hmacSha256).pipe(Effect.orDie)

  return reportKey(key)
})

const utf8 = new TextEncoder()

export const digester =
  (mac: Mac.Mac["Service"], key: ReportKey) =>
  (label: string): Effect.Effect<Digest> =>
    mac.sign(key, utf8.encode(label)).pipe(Effect.orDie)
