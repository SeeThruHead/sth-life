import { describe, expect, it } from "@effect/vitest"
import { BunServices } from "@effect/platform-bun"
import { ConfigProvider, Effect, FileSystem, Layer, Option } from "effect"
import { FetchHttpClient } from "effect/http"
import * as App from "@sth-life/platform/App.ts"
import * as BusLog from "@sth-life/platform/BusLog.ts"
import { fetchWhileRunning, reportAddress } from "@sth-life/platform/App.testing.ts"
import { definition } from "./Definition.ts"

const withLogin = ConfigProvider.layer(
  ConfigProvider.fromUnknown({
    OIDC_ENABLED: "true",
    OIDC_ISSUER: "https://login.test",
    OIDC_CLIENT_ID: "client",
    OIDC_CLIENT_SECRET: "secret",
    OIDC_REDIRECT_URI: "https://app.test/auth/oidc/callback",
    OTEL_EXPORTER_OTLP_ENDPOINT: "http://127.0.0.1:4318"
  })
)

const environments = [
  ["with no login or collector configured", ConfigProvider.layer(ConfigProvider.fromUnknown({}))],
  ["with Pocket ID login and a trace collector", withLogin]
] as const

describe("the app definition", () => {
  it.live.each(environments)(
    "starts under the platform %s, with its own database, and answers its health check",
    ([, environment]) =>
      Effect.gen(function* () {
        const fs = yield* FileSystem.FileSystem
        const folder = yield* fs.makeTempDirectoryScoped()

        const health = yield* fetchWhileRunning(
          (address) =>
            App.layer(
              { ...definition, layer: Layer.mergeAll(definition.layer, reportAddress(address)) },
              { port: 0, folder, collector: Option.none(), restart: Effect.void }
            ).pipe(Layer.provide(Layer.merge(environment, BusLog.layer(`${folder}/bus.db`)))),
          "/healthz"
        )

        expect(health).toBe("ok")
        const exists = yield* fs.exists(`${folder}/${definition.name}.db`)
        expect(exists).toBe(true)
      }).pipe(Effect.scoped, Effect.provide([BunServices.layer, FetchHttpClient.layer]))
  )
})
