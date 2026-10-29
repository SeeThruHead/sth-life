import { Context, Effect, Layer, Schema } from "effect"
import { FetchHttpClient } from "effect/http"
import { RpcClient, RpcSerialization } from "effect/rpc"
import type { Day } from "@sth-life/kernel/Day.ts"
import { hostPath } from "@sth-life/framework/SliceContract.ts"
import { RewardsApi, RewardsRefused, slice } from "../Api.ts"
import type { Overview, RewardId, RewardView } from "../Api.ts"

export type Start = { readonly habitId: string; readonly habitName: string; readonly today: Day }

const unreachable = new RewardsRefused({ reason: "Rewards can't be reached right now. Try again." })

const refused = <A, E, R>(call: Effect.Effect<A, E, R>) =>
  Effect.mapError(call, (error) => (Schema.is(RewardsRefused)(error) ? error : unreachable))

export class RewardsClient extends Context.Service<
  RewardsClient,
  {
    readonly overview: Effect.Effect<Overview, RewardsRefused>
    start(input: Start): Effect.Effect<RewardView, RewardsRefused>
    stop(rewardId: RewardId): Effect.Effect<void, RewardsRefused>
  }
>()("rewards-slice/client/RewardsClient") {
  static readonly layer = (origin: string): Layer.Layer<RewardsClient> =>
    Layer.effect(
      RewardsClient,
      Effect.map(RpcClient.make(RewardsApi), (client) =>
        RewardsClient.of({
          overview: refused(client.GetOverview()),
          start: (input) => refused(client.StartReward(input)),
          stop: (rewardId) => refused(client.StopReward({ rewardId }))
        })
      )
    ).pipe(
      Layer.provide(RpcClient.layerProtocolHttp({ url: `${origin}${hostPath(slice)}` })),
      Layer.provide([FetchHttpClient.layer, RpcSerialization.layerNdjson])
    )
}
