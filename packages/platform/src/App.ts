import { BunCrypto, BunHttpServer, BunServices } from "@effect/platform-bun"
import { Config, Deferred, Duration, Effect, FileSystem, Layer, Option } from "effect"
import { FetchHttpClient } from "effect/http"
import type { Bus } from "@sth-life/framework/Bus.ts"
import { BusRepo } from "@sth-life/framework/BusRepo.ts"
import * as Internal from "@sth-life/framework/Internal.ts"
import * as Database from "@sth-life/framework/Database.ts"
import * as Observability from "@sth-life/framework/Observability.ts"
import { Publisher } from "@sth-life/framework/Publisher.ts"
import { relay } from "@sth-life/framework/Relay.ts"
import * as Snapshot from "@sth-life/framework/Snapshot.ts"
import * as BusLog from "./BusLog.ts"
import { limitedTo } from "./Files.ts"
import { withPlatform } from "./Migrations.ts"

export type Settings = {
  readonly port: number
  readonly folder: string
  readonly collector: Option.Option<URL>
  readonly restart: Effect.Effect<void>
}

const ClientDir = Config.option(Config.String("CLIENT_DIR"))

const shutdownGrace = Duration.seconds(1)

const files = (folder: string) =>
  Layer.effect(
    FileSystem.FileSystem,
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem
      const client = yield* ClientDir

      return limitedTo(folder, Option.toArray(client))(fs)
    })
  ).pipe(Layer.provide(BunServices.layer))

const platform = Layer.merge(BunServices.layer, BunCrypto.layer)

const services = (name: string, migrations: Database.Migrations, settings: Settings) => {
  const database = Database.layer({
    filename: `${settings.folder}/${name}.db`,
    migrations: withPlatform(migrations)
  })
  const bus = Layer.provideMerge(Publisher.layer, BusRepo.layer).pipe(Layer.provide([database, platform]))

  const snapshots = Snapshot.layer(name, settings.restart).pipe(Layer.provide(database))

  return Layer.mergeAll(
    database,
    bus,
    snapshots,
    BunHttpServer.layer({ port: settings.port, gracefulShutdownTimeout: shutdownGrace }),
    platform,
    FetchHttpClient.layer,
    files(settings.folder)
  )
}

export type Provided = Layer.Success<ReturnType<typeof services>> | Bus

export type Definition<E> = {
  readonly name: string
  readonly version: string
  readonly migrations: Database.Migrations
  readonly layer: Layer.Layer<never, E, Provided>
}

export const make = <E>(definition: Definition<E>): Definition<E> => definition

export const optional = <E, S, E2>(
  definition: Definition<E>,
  unit: string,
  layer: Layer.Layer<S, E2, Provided>
): Definition<E | E2 | Config.ConfigError> => ({
  ...definition,
  layer: Layer.unwrap(
    Effect.map(Internal.running, (running) =>
      running.has(unit) ? definition.layer.pipe(Layer.provide(layer)) : definition.layer
    )
  )
})

const relaying = (name: string) => Layer.effectDiscard(Effect.forkScoped(relay(name, "200 millis")))

export const layer = <E>(definition: Definition<E>, settings: Settings) =>
  Layer.mergeAll(definition.layer, relaying(definition.name)).pipe(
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

export const restarting = <E, R>(
  launch: (restart: Effect.Effect<void>) => Effect.Effect<never, E, R>,
  after: Duration.Input = "1 second"
): Effect.Effect<never, E, R> =>
  Effect.gen(function* () {
    const requested = yield* Deferred.make<void>()
    const restart = Effect.asVoid(Effect.forkDetach(Effect.delay(Deferred.succeed(requested, undefined), after)))

    return yield* Effect.raceFirst(launch(restart), Deferred.await(requested))
  }).pipe(Effect.forever)

export const serve = Effect.fnUntraced(function* <E>(definition: Definition<E>) {
  const settings = yield* SettingsConfig

  return yield* restarting((restart) =>
    Layer.launch(
      layer(definition, { ...settings, restart }).pipe(Layer.provide(BusLog.layer(`${settings.folder}/bus.db`)))
    )
  )
})
