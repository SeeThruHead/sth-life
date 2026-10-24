import { Config, Context, Crypto, Effect, Layer, Option, Redacted, Result, Schema } from "effect"
import { Base64Url } from "effect/encoding"

export class VaultError extends Schema.TaggedError<VaultError, { readonly brand: unique symbol }>()("VaultError", {
  reason: Schema.String
}) {
  override get message() {
    return `The stored budget token can't be read: ${this.reason}`
  }
}

const bytesOf = (text: string): Effect.Effect<Uint8Array<ArrayBuffer>, VaultError> =>
  Result.match(Base64Url.decode(text), {
    onFailure: () => Effect.fail(new VaultError({ reason: "it isn't base64url" })),
    onSuccess: (bytes) => Effect.succeed(new Uint8Array(bytes))
  })

const subtle = <A>(run: () => Promise<A>, reason: string): Effect.Effect<A, VaultError> =>
  Effect.tryPromise({ try: run, catch: () => new VaultError({ reason }) })

export class Vault extends Context.Service<
  Vault,
  {
    seal(plain: string): Effect.Effect<string, VaultError>
    open(sealed: string): Effect.Effect<string, VaultError>
  }
>()("wish-farm/domains/budget/Vault") {
  static readonly layer = (key: Redacted.Redacted): Layer.Layer<Vault, VaultError, Crypto.Crypto> =>
    Layer.effect(
      Vault,
      Effect.gen(function* () {
        const crypto = yield* Crypto.Crypto
        const raw = yield* bytesOf(Redacted.value(key))
        const aes = yield* subtle(
          () => globalThis.crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]),
          "the key must be 32 bytes, base64url"
        )

        const seal = Effect.fn("Vault.seal")(function* (plain: string) {
          const iv = new Uint8Array(yield* crypto.randomBytes(12).pipe(Effect.orDie))
          const sealed = yield* subtle(
            () => globalThis.crypto.subtle.encrypt({ name: "AES-GCM", iv }, aes, new TextEncoder().encode(plain)),
            "encryption failed"
          )

          return `${Base64Url.encode(iv)}.${Base64Url.encode(new Uint8Array(sealed))}`
        })

        const open = Effect.fn("Vault.open")(function* (sealed: string) {
          const parts = yield* Effect.fromOption(Option.fromNullishOr(/^([^.]*)\.([^.]*)$/.exec(sealed))).pipe(
            Effect.mapError(() => new VaultError({ reason: "it isn't base64url" }))
          )
          const iv = yield* bytesOf(String(parts[1]))
          const body = yield* bytesOf(String(parts[2]))
          const plain = yield* subtle(
            () => globalThis.crypto.subtle.decrypt({ name: "AES-GCM", iv }, aes, body),
            "it was sealed with another key, or changed"
          )

          return new TextDecoder().decode(plain)
        })

        return Vault.of({ seal, open })
      })
    )

  static readonly unset: Layer.Layer<Vault> = Layer.succeed(
    Vault,
    Vault.of({
      seal: () => Effect.fail(new VaultError({ reason: "budget connections aren't set up on this server" })),
      open: () => Effect.fail(new VaultError({ reason: "budget connections aren't set up on this server" }))
    })
  )

  static readonly fromConfig: Layer.Layer<Vault, VaultError | Config.ConfigError, Crypto.Crypto> = Layer.unwrap(
    Effect.map(Config.option(Config.Redacted("BUDGET_TOKEN_KEY")), (key) =>
      Option.match(key, { onNone: () => Vault.unset, onSome: Vault.layer })
    )
  )
}
