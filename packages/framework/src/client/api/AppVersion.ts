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

export class AppVersion extends Context.Service<
  AppVersion,
  {
    readonly check: Effect.Effect<void>
    readonly takeUpdate: Effect.Effect<void>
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

        return AppVersion.of({ check, takeUpdate })
      })
    ).pipe(Layer.provide(FetchHttpClient.layer))
}
