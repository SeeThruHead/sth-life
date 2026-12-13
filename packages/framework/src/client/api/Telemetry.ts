import { Duration, Effect, Layer } from "effect"
import { FetchHttpClient } from "effect/http"
import { OtlpSerialization, OtlpTracer } from "effect/observability"
import * as Build from "./Build.ts"

const tracer = (origin: string, serviceName: string) =>
  Effect.sync(() => {
    const build = Build.current()

    return OtlpTracer.layer({
      url: `${origin}/otel/v1/traces`,
      resource: { serviceName, serviceVersion: build.commit, attributes: { "app.build.entry": build.entry } },
      exportInterval: Duration.seconds(2),
      maxBatchSize: 100
    })
  })

export const layer = (origin: string, serviceName: string) =>
  Layer.unwrap(tracer(origin, serviceName)).pipe(
    Layer.provide([FetchHttpClient.layer, OtlpSerialization.layerJson]),
    Layer.provide(Layer.succeed(FetchHttpClient.RequestInit, { keepalive: true }))
  )
