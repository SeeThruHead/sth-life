import { BunCrypto } from "@effect/platform-bun"
import { Effect, Layer } from "effect"
import type { Duration } from "effect"
import { HttpRouter, HttpServerResponse } from "effect/http"
import * as Internal from "@sth-life/framework/Internal.ts"
import * as Workflow from "@sth-life/framework/Workflow.ts"
import { Workflows } from "@sth-life/framework/Workflow.ts"
import { WorkflowRepo } from "@sth-life/framework/WorkflowRepo.ts"
import * as App from "@sth-life/platform/App.ts"
import { RewardsApi } from "@sth-life/rewards-contract/Rewards.ts"
import { Rewards } from "../domains/rewards/Rewards.ts"
import { RewardsHandlers } from "../features/rewards/handlers.ts"
import type { Peers } from "../features/rewards/peers.ts"
import { scores } from "../features/rewards/scores.ts"
import { rewardWeek } from "../features/rewards/week.ts"
import * as LivePeers from "./Peers.ts"
import { migrations } from "./migrations.ts"

export const version = "0.1.0"

const health = HttpRouter.add("GET", "/healthz", HttpServerResponse.text("ok"))

export const workflowsWith = <E, R>(peers: Layer.Layer<Peers, E, R>) =>
  Layer.unwrap(
    Effect.map(Effect.context<Peers>(), (context) => Workflows.layer([Workflow.register(rewardWeek, context)]))
  ).pipe(Layer.provideMerge(peers), Layer.provideMerge(WorkflowRepo.layer))

export const servicesWith = <E, R>(peers: Layer.Layer<Peers, E, R>) =>
  Layer.mergeAll(workflowsWith(peers), Rewards.layer).pipe(Layer.provide(BunCrypto.layer))

export const unitWith = <E, R>(peers: Layer.Layer<Peers, E, R>, every: Duration.Input) =>
  Layer.mergeAll(Internal.serve(RewardsApi, RewardsHandlers), health, Workflows.worker(every), scores).pipe(
    Layer.provide(servicesWith(peers))
  )

export const definition = App.make({
  name: "rewards",
  version,
  migrations,
  layer: HttpRouter.serve(unitWith(LivePeers.layer, "5 seconds"), { disableLogger: true })
})
