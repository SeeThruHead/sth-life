import type { IsOfflineError } from "@livestore/common"
import { Effect, Layer, Stream, Tracer } from "effect"
import { RpcClient, RpcSerialization } from "effect/rpc"
import type { RpcClientError } from "effect/rpc"
import type { Unauthenticated } from "../../Auth.ts"
import { backend, offline, quietIsOffline } from "../../SyncBackend.ts"
import { Sync } from "../../SyncProtocol.ts"
import type { SyncRejected } from "../../SyncProtocol.ts"
import type { StoreId } from "@sth-life/kernel/Ids.ts"

type Failure = RpcClientError.RpcClientError | Unauthenticated | SyncRejected

const unreachable = (error: Failure): IsOfflineError | SyncRejected =>
  error._tag === "SyncRejected" ? error : offline(error)

export const rpcSync = (url: string) =>
  backend(
    Effect.gen(function* () {
      const client = yield* RpcClient.make(Sync).pipe(
        Effect.provide(RpcClient.layerProtocolHttp({ url }).pipe(Layer.provide(RpcSerialization.layerNdjson)))
      )

      return quietIsOffline({
        pull: (storeId: StoreId, after: number, live: boolean) =>
          client
            .Pull({ storeId, after, live })
            .pipe(Stream.mapError(unreachable), Stream.provideService(Tracer.DisablePropagation, true)),
        send: (storeId: StoreId, batch: Parameters<typeof client.Push>[0]["batch"]) =>
          client
            .Push({ storeId, batch })
            .pipe(Effect.mapError(unreachable), Effect.provideService(Tracer.DisablePropagation, true))
      })
    })
  )
