import { Effect, Layer, Option } from "effect"
import { McpProtocol, McpServer } from "effect/ai"
import { HttpRouter, HttpServerResponse, HttpStaticServer } from "effect/http"
import { RpcSerialization, RpcServer } from "effect/rpc"
import { Identity } from "@sth-life/framework/identity/Identity.ts"
import { IdentityRepo } from "@sth-life/framework/identity/IdentityRepo.ts"
import { Passwords } from "@sth-life/framework/identity/Passwords.ts"
import { Budget } from "../domains/budget/Budget.ts"
import { BudgetRepo } from "../domains/budget/BudgetRepo.ts"
import { Vault } from "../domains/budget/Vault.ts"
import { YnabSource } from "../domains/budget/YnabSource.ts"
import { YnabClient } from "@sth-life/ynab/YnabClient.ts"
import { Plan } from "../domains/plan/Plan.ts"
import { PlanRepo } from "../domains/plan/PlanRepo.ts"
import * as Authentication from "@sth-life/framework/Authentication.ts"
import { Oidc } from "@sth-life/framework/Oidc.ts"
import type { OidcConfig } from "@sth-life/framework/Oidc.ts"
import * as Admins from "@sth-life/framework/Admins.ts"
import { Outbox, deliverer } from "@sth-life/framework/Outbox.ts"
import { keepInStep } from "../features/budget/keepInStep.ts"
import { OutboxRepo } from "@sth-life/framework/OutboxRepo.ts"
import { EventLog } from "@sth-life/framework/EventLog.ts"
import { EventLogRepo } from "@sth-life/framework/EventLogRepo.ts"
import * as ServerStores from "@sth-life/framework/ServerStores.ts"
import { schema } from "./LiveSchema.ts"
import * as SyncRoutes from "@sth-life/framework/SyncRoutes.ts"
import * as AccountRoutes from "./AccountRoutes.ts"
import * as HttpTracing from "@sth-life/framework/HttpTracing.ts"
import * as Session from "./Session.ts"
import { Api } from "./Api.ts"
import { RpcHandlers, ToolHandlers } from "./Handlers.ts"
import * as OidcRoutes from "./OidcRoutes.ts"
import * as TelemetryRoutes from "@sth-life/framework/TelemetryRoutes.ts"
import { Tools } from "./Tools.ts"
import { scheduledRefresh } from "../features/budget/scheduled.ts"

export const version = "0.1.0"

const Rpc = RpcServer.layerHttp({ group: Api, path: "/rpc", protocol: "http" }).pipe(
  Layer.provide([RpcHandlers, Authentication.rpcLayer, RpcSerialization.layerNdjson])
)

const Mcp = McpServer.toolkit(Tools).pipe(
  Layer.provideMerge(
    McpServer.layerHttp({
      name: "wish-farm",
      version,
      path: "/mcp",
      protocols: [McpProtocol.v2025_11_25, McpProtocol.v2025_06_18, McpProtocol.v2025_03_26]
    })
  ),
  Layer.provide(ToolHandlers),
  Layer.provide(Authentication.bearerMiddleware.layer)
)

const Health = HttpRouter.add("GET", "/healthz", HttpServerResponse.text("ok"))

export const Live = ServerStores.layer(schema).pipe(
  Layer.provideMerge(EventLog.layer),
  Layer.provide(EventLogRepo.layer)
)

const Domains = Layer.mergeAll(
  Identity.layerNoDeps,
  Identity.actorResolverNoDeps,
  Identity.agentPrivacyNoDeps,
  Admins.layer.pipe(Layer.provide(Identity.actorResolverNoDeps)),
  Plan.layerNoDeps,
  Budget.layerNoDeps,
  Session.layer
).pipe(Layer.provide([IdentityRepo.layer, PlanRepo.layer, BudgetRepo.layer]), Layer.provideMerge(Live))

const BudgetSources = Layer.mergeAll(YnabSource.pipe(Layer.provide(YnabClient.layer)), Vault.fromConfig)

const Framework = Layer.unwrap(
  Effect.gen(function* () {
    const context = yield* Effect.context<Budget | Plan | Identity>()

    return Outbox.layer([deliverer(Budget.keepInStep, (job) => keepInStep(job).pipe(Effect.provideContext(context)))])
  })
).pipe(Layer.provide(OutboxRepo.layer))

export const Services = Framework.pipe(Layer.provideMerge(Domains), Layer.provide(Passwords.bun))

export type Options = {
  readonly cookie: AccountRoutes.CookiePolicy
  readonly clientRoot: Option.Option<string>
  readonly oidc?: OidcConfig
  readonly collector?: URL
}

const hashedAssets = "public, max-age=31536000, immutable"

const Client = (root: Option.Option<string>) =>
  Option.match(root, {
    onNone: () => Layer.empty,
    onSome: (path) =>
      Layer.mergeAll(
        HttpStaticServer.layer({ root: path, spa: true, cacheControl: "no-cache" }),
        HttpStaticServer.layer({ root: `${path}/assets`, prefix: "/assets", cacheControl: hashedAssets })
      )
  })

const Login = (options: Options) =>
  options.oidc === undefined
    ? AccountRoutes.layer(options.cookie)
    : Layer.mergeAll(
        AccountRoutes.layer(options.cookie, false),
        OidcRoutes.layer(options.cookie, options.oidc.redirectUri).pipe(Layer.provide(Oidc.layer(options.oidc)))
      )

const Telemetry = (options: Options) =>
  TelemetryRoutes.layer(Option.fromNullishOr(options.collector)).pipe(
    Layer.provide(Authentication.quietSessionMiddleware.layer)
  )

const Endpoints = (options: Options) =>
  Layer.mergeAll(Rpc, SyncRoutes.layer, Mcp, Health, Login(options), Telemetry(options), Client(options.clientRoot))

export const RoutesWith = (options: Options) => Endpoints(options).pipe(Layer.provide(Services))

export const App = (options: Options) =>
  Layer.mergeAll(
    HttpRouter.serve(Layer.mergeAll(Endpoints(options), HttpTracing.untracedRequests), { disableLogger: true }),
    Outbox.worker,
    scheduledRefresh
  ).pipe(Layer.provide(Services), Layer.provide(BudgetSources), Layer.provide(HttpTracing.layer))
