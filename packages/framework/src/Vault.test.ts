import { assert, describe, it } from "@effect/vitest"
import { Effect, Layer, Redacted } from "effect"
import { Base64Url } from "effect/encoding"
import { BunCrypto } from "@effect/platform-bun"
import { Vault } from "./Vault.ts"

const key = (fill: number) => Redacted.make(Base64Url.encode(Uint8Array.from({ length: 32 }, () => fill)))

const withKey = (fill: number) => Vault.layer(key(fill)).pipe(Layer.provide(BunCrypto.layer))

const vault = Effect.service(Vault)

const sealWith = (fill: number, plain: string) =>
  Effect.flatMap(vault, (each) => each.seal(plain)).pipe(Effect.provide(withKey(fill)))

const openWith = (fill: number, sealed: string) =>
  Effect.flatMap(vault, (each) => each.open(sealed)).pipe(Effect.provide(withKey(fill)))

describe("the token vault", () => {
  it.effect("a sealed token opens with the same key and never shows the token", () =>
    Effect.gen(function* () {
      const sealed = yield* sealWith(1, "ynab-token-123")

      assert.notInclude(sealed, "ynab-token-123")
      const opened = yield* openWith(1, sealed)
      assert.strictEqual(opened, "ynab-token-123")
      const resealed = yield* sealWith(1, "ynab-token-123")
      assert.notStrictEqual(sealed, resealed)
    })
  )

  it.effect("another key, a changed token or garbage can't be opened, and a bad key is refused", () =>
    Effect.gen(function* () {
      const sealed = yield* sealWith(1, "ynab-token-123")

      const failures = yield* Effect.all([
        Effect.flip(openWith(2, sealed)),
        Effect.flip(openWith(1, `${sealed}AA`)),
        Effect.flip(openWith(1, "not base64!")),
        Effect.flip(openWith(1, "AAAA.not base64!")),
        Effect.flip(
          Effect.provide(
            vault,
            Vault.layer(Redacted.make(Base64Url.encode(new Uint8Array(5)))).pipe(Layer.provide(BunCrypto.layer))
          )
        ),
        Effect.flip(Effect.provide(vault, Vault.layer(Redacted.make("!!")).pipe(Layer.provide(BunCrypto.layer))))
      ])

      assert.deepStrictEqual(
        failures.map((failure) => failure.message),
        [
          "The stored token can't be read: it was sealed with another key, or changed",
          "The stored token can't be read: it was sealed with another key, or changed",
          "The stored token can't be read: it isn't base64url",
          "The stored token can't be read: it isn't base64url",
          "The stored token can't be read: the key must be 32 bytes, base64url",
          "The stored token can't be read: it isn't base64url"
        ]
      )
    })
  )

  it.effect("with no key configured, nothing can be sealed or opened, and the server says why", () =>
    Effect.gen(function* () {
      const failures = yield* Effect.all([
        Effect.flip(Effect.flatMap(vault, (each) => each.seal("token"))),
        Effect.flip(Effect.flatMap(vault, (each) => each.open("a.b")))
      ]).pipe(Effect.provide(Vault.fromConfig("BUDGET_TOKEN_KEY").pipe(Layer.provide(BunCrypto.layer))))

      assert.deepStrictEqual(
        failures.map((failure) => failure.message),
        [
          "The stored token can't be read: secrets aren't set up on this server",
          "The stored token can't be read: secrets aren't set up on this server"
        ]
      )
    })
  )
})
