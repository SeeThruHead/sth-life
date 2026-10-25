import { Context, Layer } from "effect"
import { FetchHttpClient } from "effect/http"
import { RpcClient, RpcSerialization } from "effect/rpc"
import type { RpcClientError } from "effect/rpc"
import { Api } from "../../app/Api.ts"

export type Rpcs = RpcClient.FromGroup<typeof Api, RpcClientError.RpcClientError>

export class ApiClient extends Context.Service<ApiClient, Rpcs>()("wish-farm/client/ApiClient") {
  static readonly layer = (origin: string): Layer.Layer<ApiClient> =>
    Layer.effect(ApiClient, RpcClient.make(Api)).pipe(
      Layer.provide(RpcClient.layerProtocolHttp({ url: `${origin}/rpc` })),
      Layer.provide([FetchHttpClient.layer, RpcSerialization.layerNdjson])
    )
}
