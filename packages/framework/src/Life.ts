import { Config, Effect, Layer, Option } from "effect"
import { McpProtocol, McpServer } from "effect/ai"
import type { Tool, Toolkit } from "effect/ai"
import { HttpRouter, HttpServerResponse, HttpStaticServer } from "effect/http"
import { RpcSerialization, RpcServer } from "effect/rpc"
import type { Rpc, RpcGroup } from "effect/rpc"
import type { LiveStoreSchema } from "@livestore/livestore"
import type { UserId } from "@sth-life/kernel/Ids.ts"
import * as AccountRoutes from "./account/AccountRoutes.ts"
import * as OidcRoutes from "./account/OidcRoutes.ts"
import { NewUser } from "./account/sessions.ts"
import * as Admins from "./Admins.ts"
import * as Authentication from "./Authentication.ts"
import type { Migrations } from "./Database.ts"
import { EventLog } from "./EventLog.ts"
import { EventLogRepo } from "./EventLogRepo.ts"
import * as HttpTracing from "./HttpTracing.ts"
import { Identity } from "./identity/Identity.ts"
import { IdentityRepo } from "./identity/IdentityRepo.ts"
import { Passwords } from "./identity/Passwords.ts"
import { NewUserPreferences, defaultPreferences } from "./identity/Preferences.ts"
import type { Preferences } from "./identity/Preferences.ts"
import { Oidc } from "./Oidc.ts"
import type { OidcConfig } from "./Oidc.ts"
import { Outbox } from "./Outbox.ts"
import type { Deliverer } from "./Outbox.ts"
import { OutboxRepo } from "./OutboxRepo.ts"
import * as ServerStores from "./ServerStores.ts"
import * as Slice from "./Slice.ts"
import * as SyncRoutes from "./SyncRoutes.ts"
import * as TelemetryRoutes from "./TelemetryRoutes.ts"

export type Declaration<
  R extends Rpc.Any,
  Tools extends Record<string, Tool.Any>,
  HE,
  HR,
  TE,
  TR,
  DOut,
  DE,
  DR,
  XR,
  JE,
  JR,
  IE = never,
  IR = never
> = {
  readonly name: string
  readonly version: string
  readonly migrations: Migrations
  readonly live: LiveStoreSchema
  readonly api: RpcGroup.RpcGroup<R>
  readonly handlers: Layer.Layer<Rpc.ToHandler<R>, HE, HR>
  readonly tools: Toolkit.Toolkit<Tools>
  readonly toolHandlers: Layer.Layer<Tool.HandlersFor<Tools>, TE, TR>
  readonly domains: Layer.Layer<DOut, DE, DR>
  readonly deliverers: Effect.Effect<ReadonlyArray<Deliverer>, never, XR>
  readonly jobs: Layer.Layer<never, JE, JR>
  readonly newUserPreferences: Preferences
  readonly internal?: Layer.Layer<never, IE, IR>
  readonly slices?: ReadonlyArray<string>
}

export type Options = {
  readonly cookie: AccountRoutes.CookiePolicy
  readonly clientRoot: Option.Option<string>
  readonly oidc: Option.Option<OidcConfig>
  readonly collector: Option.Option<URL>
}

const OidcSettings = Config.all({
  issuer: Config.URL("OIDC_ISSUER"),
  clientId: Config.NonEmptyString("OIDC_CLIENT_ID"),
  clientSecret: Config.Redacted("OIDC_CLIENT_SECRET"),
  redirectUri: Config.URL("OIDC_REDIRECT_URI")
})

const Settings = Config.all({
  clientRoot: Config.option(Config.String("CLIENT_DIR")),
  secureCookies: Config.Boolean("SECURE_COOKIES").pipe(Config.withDefault(false)),
  oidcEnabled: Config.Boolean("OIDC_ENABLED").pipe(Config.withDefault(false)),
  collector: Config.option(Config.URL("OTEL_EXPORTER_OTLP_ENDPOINT"))
})

export const options = Effect.gen(function* () {
  const settings = yield* Settings
  const oidc = yield* settings.oidcEnabled ? Effect.asSome(OidcSettings) : Effect.succeedNone
  const read: Options = {
    cookie: { secure: settings.secureCookies },
    clientRoot: settings.clientRoot,
    oidc,
    collector: settings.collector
  }

  return read
})

export const standardPreferences = defaultPreferences

export const welcome = <R>(greet: Effect.Effect<(userId: UserId) => Effect.Effect<void>, never, R>) =>
  Layer.effect(NewUser, greet)

const hashedAssets = "public, max-age=31536000, immutable"

const client = (root: Option.Option<string>) =>
  Option.match(root, {
    onNone: () => Layer.empty,
    onSome: (path) =>
      Layer.mergeAll(
        HttpStaticServer.layer({ root: path, spa: true, cacheControl: "no-cache" }),
        HttpStaticServer.layer({ root: `${path}/assets`, prefix: "/assets", cacheControl: hashedAssets })
      )
  })

const login = (settings: Options) =>
  Option.match(settings.oidc, {
    onNone: () => AccountRoutes.layer(settings.cookie, true),
    onSome: (oidc) =>
      Layer.mergeAll(
        AccountRoutes.layer(settings.cookie, false),
        OidcRoutes.layer(settings.cookie, oidc.redirectUri).pipe(Layer.provide(Oidc.layer(oidc)))
      )
  })

const health = HttpRouter.add("GET", "/healthz", HttpServerResponse.text("ok"))

const slicesOf = (app: string, slices: ReadonlyArray<string>) =>
  Layer.mergeAll(Layer.empty, ...slices.map((slice) => Slice.forwarding(app, slice))).pipe(
    Layer.provide(Authentication.sessionMiddleware.layer)
  )

export const live = (schema: LiveStoreSchema) =>
  ServerStores.layer(schema).pipe(Layer.provideMerge(EventLog.layer), Layer.provide(EventLogRepo.layer))

export const services = <
  R extends Rpc.Any,
  Tools extends Record<string, Tool.Any>,
  HE,
  HR,
  TE,
  TR,
  DOut,
  DE,
  DR,
  XR,
  JE,
  JR,
  IE = never,
  IR = never
>(
  declaration: Declaration<R, Tools, HE, HR, TE, TR, DOut, DE, DR, XR, JE, JR, IE, IR>,
  passwords: Layer.Layer<Passwords>
) => {
  const identity = Layer.mergeAll(
    Identity.today.pipe(Layer.provideMerge(Identity.layerNoDeps)),
    Identity.actorResolverNoDeps,
    Identity.agentPrivacyNoDeps,
    Admins.layer.pipe(Layer.provide(Identity.actorResolverNoDeps)),
    Authentication.SessionCookie.named(declaration.name)
  ).pipe(
    Layer.provide(Layer.succeed(NewUserPreferences, declaration.newUserPreferences)),
    Layer.provideMerge(IdentityRepo.layer)
  )
  const domains = declaration.domains.pipe(Layer.provideMerge(identity), Layer.provideMerge(live(declaration.live)))
  const outbox = Layer.unwrap(Effect.map(declaration.deliverers, Outbox.layer)).pipe(Layer.provide(OutboxRepo.layer))

  return outbox.pipe(Layer.provideMerge(domains), Layer.provide(passwords))
}

export const endpoints = <
  R extends Rpc.Any,
  Tools extends Record<string, Tool.Any>,
  HE,
  HR,
  TE,
  TR,
  DOut,
  DE,
  DR,
  XR,
  JE,
  JR,
  IE = never,
  IR = never
>(
  declaration: Declaration<R, Tools, HE, HR, TE, TR, DOut, DE, DR, XR, JE, JR, IE, IR>,
  settings: Options
) => {
  const rpc = RpcServer.layerHttp({ group: declaration.api, path: "/rpc", protocol: "http" }).pipe(
    Layer.provide([declaration.handlers, Authentication.rpcLayer, RpcSerialization.layerNdjson])
  )
  const mcp = McpServer.toolkit(declaration.tools).pipe(
    Layer.provideMerge(
      McpServer.layerHttp({
        name: declaration.name,
        version: declaration.version,
        path: "/mcp",
        protocols: [McpProtocol.v2025_11_25, McpProtocol.v2025_06_18, McpProtocol.v2025_03_26]
      })
    ),
    Layer.provide(declaration.toolHandlers),
    Layer.provide(Authentication.bearerMiddleware.layer)
  )
  const telemetry = TelemetryRoutes.layer(settings.collector).pipe(
    Layer.provide(Authentication.quietSessionMiddleware.layer)
  )

  return Layer.mergeAll(
    rpc,
    SyncRoutes.layer,
    mcp,
    health,
    login(settings),
    telemetry,
    client(settings.clientRoot),
    declaration.internal ?? Layer.empty,
    slicesOf(declaration.name, declaration.slices ?? [])
  )
}

export const assemble = <
  R extends Rpc.Any,
  Tools extends Record<string, Tool.Any>,
  HE,
  HR,
  TE,
  TR,
  DOut,
  DE,
  DR,
  XR,
  JE,
  JR,
  IE = never,
  IR = never
>(
  declaration: Declaration<R, Tools, HE, HR, TE, TR, DOut, DE, DR, XR, JE, JR, IE, IR>,
  settings: Options
) =>
  Layer.mergeAll(
    HttpRouter.serve(Layer.mergeAll(endpoints(declaration, settings), HttpTracing.untracedRequests), {
      disableLogger: true
    }),
    Outbox.worker,
    declaration.jobs
  ).pipe(Layer.provide(services(declaration, Passwords.bun)), Layer.provide(HttpTracing.layer))

export const app = <
  R extends Rpc.Any,
  Tools extends Record<string, Tool.Any>,
  HE,
  HR,
  TE,
  TR,
  DOut,
  DE,
  DR,
  XR,
  JE,
  JR,
  IE = never,
  IR = never
>(
  declaration: Declaration<R, Tools, HE, HR, TE, TR, DOut, DE, DR, XR, JE, JR, IE, IR>
) => ({
  name: declaration.name,
  version: declaration.version,
  migrations: declaration.migrations,
  layer: Layer.unwrap(Effect.map(options, (settings) => assemble(declaration, settings)))
})

export const routes = <
  R extends Rpc.Any,
  Tools extends Record<string, Tool.Any>,
  HE,
  HR,
  TE,
  TR,
  DOut,
  DE,
  DR,
  XR,
  JE,
  JR,
  IE = never,
  IR = never
>(
  declaration: Declaration<R, Tools, HE, HR, TE, TR, DOut, DE, DR, XR, JE, JR, IE, IR>,
  settings: Options,
  passwords: Layer.Layer<Passwords>
) => endpoints(declaration, settings).pipe(Layer.provide(services(declaration, passwords)))
