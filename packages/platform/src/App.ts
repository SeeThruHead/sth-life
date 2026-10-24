import { BunHttpServer, BunServices } from "@effect/platform-bun"
import { Config, Effect, FileSystem, Layer, Option } from "effect"
import { FetchHttpClient } from "effect/http"
import * as Database from "@sth-life/framework/Database.ts"
import * as Observability from "@sth-life/framework/Observability.ts"
import { limitedTo } from "./Files.ts"

export type Settings = {
  readonly port: number
  readonly folder: string
  readonly collector: Option.Option<URL>
}

const ClientDir = Config.option(Config.String("CLIENT_DIR"))

const files = (folder: string) =>
  Layer.effect(
    FileSystem.FileSystem,
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem
      const client = yield* ClientDir

      return limitedTo(folder, Option.toArray(client))(fs)
    })
  ).pipe(Layer.provide(BunServices.layer))

const services = (name: string, migrations: Database.Migrations, settings: Settings) =>
  Layer.mergeAll(
    Database.layer({ filename: `${settings.folder}/${name}.db`, migrations }),
    BunHttpServer.layer({ port: settings.port }),
    BunServices.layer,
    FetchHttpClient.layer,
    files(settings.folder)
  )

export type Provided = Layer.Success<ReturnType<typeof services>>

export type Definition<E> = {
  readonly name: string
  readonly version: string
  readonly migrations: Database.Migrations
  readonly layer: Layer.Layer<never, E, Provided>
}

export const make = <E>(definition: Definition<E>): Definition<E> => definition

export const layer = <E>(definition: Definition<E>, settings: Settings) =>
  definition.layer.pipe(
    Layer.provide(services(definition.name, definition.migrations, settings)),
    Layer.provide(
      Observability.layer({
        endpoint: settings.collector,
        serviceName: definition.name,
        serviceVersion: definition.version
      })
    )
  )

export const SettingsConfig = Config.all({
  port: Config.Port("PORT").pipe(Config.withDefault(3000)),
  folder: Config.String("DATA_DIR").pipe(Config.withDefault("/data")),
  collector: Config.option(Config.URL("OTEL_EXPORTER_OTLP_ENDPOINT"))
})

export const alone = <E>(definition: Definition<E>) =>
  Layer.unwrap(
    Effect.gen(function* () {
      const settings = yield* SettingsConfig

      return layer(definition, settings)
    })
  )
