import { Deferred, Effect, Layer } from "effect"
import { HttpClient, HttpServer } from "effect/http"

export const freePort = Effect.sync(() => {
  const probe = Bun.serve({ port: 0, fetch: () => new Response() })
  const port = probe.port ?? 0
  void probe.stop(true)

  return port
})

export const reportAddress = (address: Deferred.Deferred<string>) =>
  Layer.effectDiscard(
    HttpServer.addressFormattedWith((url) => Deferred.succeed(address, url.replace("0.0.0.0", "127.0.0.1")))
  )

export const fetchWhileRunning = Effect.fnUntraced(function* <E>(
  layer: (address: Deferred.Deferred<string>) => Layer.Layer<never, E>,
  path: string
) {
  const address = yield* Deferred.make<string>()

  const body = Deferred.await(address).pipe(
    Effect.flatMap((url) => HttpClient.get(`${url}${path}`)),
    Effect.flatMap((response) => response.text)
  )

  return yield* Effect.raceFirst(Layer.launch(layer(address)), body)
})
