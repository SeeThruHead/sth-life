import { Cause, Config, ConfigProvider, Duration, Effect, FileSystem, Layer, Option, Schedule, Schema } from "effect"
import { SecureRandom } from "effect/crypto"
import { Base64Url } from "effect/encoding"
import * as App from "./App.ts"
import * as BusLog from "./BusLog.ts"
import type { Bus } from "@sth-life/framework/Bus.ts"
import { TimeTravel } from "@sth-life/framework/TimeTravel.ts"

export class AppFailed extends Schema.TaggedError<AppFailed, { readonly brand: unique symbol }>()("AppFailed", {
  app: Schema.String,
  message: Schema.String
}) {}

type Placement = {
  readonly port: number
  readonly folder: string
  readonly collector: Option.Option<URL>
  readonly config: ConfigProvider.ConfigProvider
  readonly restart: Effect.Effect<void>
}

export type Entry = {
  readonly name: string
  readonly port: number
  readonly defaults: Readonly<Record<string, string>>
  readonly launch: (placement: Placement) => Effect.Effect<never, AppFailed, Bus>
}

export const app = <E>(
  definition: App.Definition<E>,
  port: number,
  defaults: Readonly<Record<string, string>> = {}
): Entry => ({
  name: definition.name,
  port,
  defaults,
  launch: (placement) =>
    Layer.launch(App.layer(definition, placement).pipe(Layer.provide(ConfigProvider.layer(placement.config)))).pipe(
      Effect.mapError((error) => new AppFailed({ app: definition.name, message: String(error) }))
    )
})

export type Settings = {
  readonly root: string
  readonly collector: Option.Option<URL>
  readonly restartAfter: Duration.Input
  readonly restartAtMost: Duration.Input
  readonly admins?: string
  readonly internalKey: Option.Option<string>
  readonly timeTravel?: boolean
}

type Suite = { readonly key: string; readonly peers: string }

export const peersOf = (entries: ReadonlyArray<Entry>): string =>
  entries.map((entry) => `${entry.name}=http://127.0.0.1:${entry.port}`).join(",")

const freshKey = Effect.flatMap(SecureRandom.SecureRandom, (secure) =>
  Effect.map(secure.randomBytes(32), Base64Url.encode)
)

const keyFor = (settings: Settings) =>
  Option.match(settings.internalKey, { onNone: () => freshKey, onSome: Effect.succeed })

export const prefixOf = (name: string) => name.toUpperCase().replaceAll("-", "_")

const configOf = Effect.fnUntraced(function* (name: string, defaults: Readonly<Record<string, string>>) {
  const environment = yield* ConfigProvider.ConfigProvider

  return ConfigProvider.orElse(ConfigProvider.nested(environment, prefixOf(name)), ConfigProvider.fromUnknown(defaults))
})

const backoff = (settings: Settings) =>
  Schedule.exponential(settings.restartAfter).pipe(
    Schedule.modifyDelay(({ output }) =>
      Effect.succeed(Duration.min(output, Duration.fromInputUnsafe(settings.restartAtMost)))
    )
  )

const started = Effect.fnUntraced(function* (entry: Entry, settings: Settings, suite: Suite) {
  const fs = yield* FileSystem.FileSystem
  const folder = `${settings.root}/${entry.name}`
  yield* fs.makeDirectory(folder, { recursive: true })

  const shared = {
    SUITE_INTERNAL_KEY: suite.key,
    SUITE_PEERS: suite.peers,
    ...(settings.admins === undefined ? {} : { SUITE_ADMINS: settings.admins })
  }

  const config = yield* configOf(entry.name, { ...entry.defaults, ...shared })

  return yield* App.restarting(
    (restart) => entry.launch({ port: entry.port, folder, collector: settings.collector, config, restart }),
    settings.restartAfter
  )
})

const supervised = (entry: Entry, settings: Settings, suite: Suite) =>
  started(entry, settings, suite).pipe(
    Effect.sandbox,
    Effect.tapError((cause) => Effect.logError("app stopped; restarting", Cause.pretty(cause))),
    Effect.retry({ schedule: backoff(settings), while: (cause) => !Cause.hasInterruptsOnly(cause) }),
    Effect.ignore,
    Effect.annotateLogs({ app: entry.name, port: entry.port })
  )

const travelling = (settings: Settings) =>
  settings.timeTravel === true ? TimeTravel.travelling(`${settings.root}/time-travel.json`) : Layer.empty

export const run = Effect.fnUntraced(function* (entries: ReadonlyArray<Entry>, settings: Settings) {
  const fs = yield* FileSystem.FileSystem
  yield* fs.makeDirectory(`${settings.root}/bus`, { recursive: true })
  const suite = { key: yield* keyFor(settings), peers: peersOf(entries) }

  return yield* Effect.forEach(entries, (entry) => supervised(entry, settings, suite), {
    concurrency: "unbounded",
    discard: true
  }).pipe(Effect.provide([BusLog.layer(`${settings.root}/bus/bus.db`), travelling(settings)]))
})

export const enabled = (entries: ReadonlyArray<Entry>, names: ReadonlyArray<string>): ReadonlyArray<Entry> =>
  names.length === 0 ? entries : entries.filter((entry) => names.includes(entry.name))

export const SettingsConfig = Config.all({
  apps: Config.String("APPS").pipe(
    Config.withDefault(""),
    Config.map((text) =>
      text
        .split(",")
        .map((name) => name.trim())
        .filter((name) => name !== "")
    )
  ),
  root: Config.String("DATA_DIR").pipe(Config.withDefault("/data")),
  collector: Config.option(Config.URL("OTEL_EXPORTER_OTLP_ENDPOINT")),
  admins: Config.String("ADMINS").pipe(Config.withDefault("")),
  internalKey: Config.option(Config.String("SUITE_INTERNAL_KEY")),
  timeTravel: Config.Boolean("TIME_TRAVEL").pipe(Config.withDefault(false))
})

export const fromEnvironment = Effect.fnUntraced(function* (entries: ReadonlyArray<Entry>) {
  const config = yield* SettingsConfig

  return yield* run(enabled(entries, config.apps), {
    root: config.root,
    collector: config.collector,
    admins: config.admins,
    internalKey: config.internalKey,
    timeTravel: config.timeTravel,
    restartAfter: "1 second",
    restartAtMost: "1 minute"
  })
})
