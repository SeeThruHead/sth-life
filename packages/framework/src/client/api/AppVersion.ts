import { Context, Effect, Layer, Ref } from "effect"
import { FetchHttpClient, HttpClient } from "effect/http"

const entryOf = (html: string): string | undefined => /<script[^>]*\ssrc="([^"]+)"/.exec(html)?.[1]

const loadedEntry = (): string | undefined =>
  document.querySelector('script[type="module"][src]')?.getAttribute("src") ?? undefined

const isStale = (served: string | undefined, loaded: string | undefined): boolean => {
  if (served === undefined) return false
  if (loaded === undefined) return false

  return served !== loaded
}

const typingTags = new Set(["INPUT", "TEXTAREA", "SELECT"])

const isTyping = (): boolean => typingTags.has(document.activeElement?.tagName ?? "")

export class AppVersion extends Context.Service<
  AppVersion,
  {
    readonly check: Effect.Effect<void>
    readonly takeUpdate: Effect.Effect<void>
    readonly refresh: Effect.Effect<void>
  }
>()("framework/client/AppVersion") {
  static readonly layer = (origin: string): Layer.Layer<AppVersion> =>
    Layer.effect(
      AppVersion,
      Effect.gen(function* () {
        const client = yield* HttpClient.HttpClient
        const waiting = yield* Ref.make(false)

        const check = client.get(`${origin}/`, { headers: { "cache-control": "no-cache" } }).pipe(
          Effect.flatMap((response) => response.text),
          Effect.flatMap((html) => (isStale(entryOf(html), loadedEntry()) ? Ref.set(waiting, true) : Effect.void)),
          Effect.ignore
        )

        const takeUpdate = Effect.flatMap(Ref.get(waiting), (ready) =>
          ready ? Effect.sync(() => globalThis.location.reload()) : Effect.void
        )

        const refresh = Effect.andThen(
          check,
          Effect.suspend(() => (isTyping() ? Effect.void : takeUpdate))
        )

        return AppVersion.of({ check, takeUpdate, refresh })
      })
    ).pipe(Layer.provide(FetchHttpClient.layer))
}
