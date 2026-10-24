import { Config, Effect, Layer, Option } from "effect"
import * as App from "@sth-life/platform/App.ts"
import { migrations } from "./migrations.ts"
import { App as Routes, version } from "./Routes.ts"

const OidcConfig = Config.all({
  issuer: Config.URL("OIDC_ISSUER"),
  clientId: Config.NonEmptyString("OIDC_CLIENT_ID"),
  clientSecret: Config.Redacted("OIDC_CLIENT_SECRET"),
  redirectUri: Config.URL("OIDC_REDIRECT_URI")
})

const AppConfig = Config.all({
  clientRoot: Config.option(Config.String("CLIENT_DIR")),
  secureCookies: Config.Boolean("SECURE_COOKIES").pipe(Config.withDefault(false)),
  oidcEnabled: Config.Boolean("OIDC_ENABLED").pipe(Config.withDefault(false)),
  collector: Config.option(Config.URL("OTEL_EXPORTER_OTLP_ENDPOINT"))
})

export const definition = App.make({
  name: "wish-farm",
  version,
  migrations,
  layer: Layer.unwrap(
    Effect.gen(function* () {
      const config = yield* AppConfig
      const oidc = yield* config.oidcEnabled ? Effect.asSome(OidcConfig) : Effect.succeedNone

      return Routes({
        cookie: { secure: config.secureCookies },
        clientRoot: config.clientRoot,
        ...(Option.isSome(config.collector) ? { collector: config.collector.value } : {}),
        ...(Option.isSome(oidc) ? { oidc: oidc.value } : {})
      })
    })
  )
})
