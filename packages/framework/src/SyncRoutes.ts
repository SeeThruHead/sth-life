import { Effect, Layer, Stream } from "effect"
import { RpcSerialization, RpcServer } from "effect/rpc"
import * as Authentication from "./Authentication.ts"
import { EventLog } from "./EventLog.ts"
import { StoreAccess } from "./StoreAccess.ts"
import type { Access } from "./StoreAccess.ts"
import { Page, Sync, SyncRejected } from "./SyncProtocol.ts"
import { Actor } from "@sth-life/kernel/Actor.ts"
import type { StoreId } from "@sth-life/kernel/Ids.ts"

const wrongStore = new SyncRejected({ reason: "WrongStore", head: 0 })

const owned = Effect.fnUntraced(function* (access: Access, storeId: StoreId) {
  const actor = yield* Actor

  if (!(yield* access.owns(actor.userId, storeId))) return yield* wrongStore

  return storeId
})

export const withHeartbeat = <E, R>(
  pages: Stream.Stream<typeof Page.Type, E, R>,
  backendId: string
): Stream.Stream<typeof Page.Type, E, R> =>
  Stream.merge(pages, Stream.tick("5 seconds").pipe(Stream.map(() => ({ batch: [], remaining: 0, backendId }))), {
    haltStrategy: "left"
  })

export const handlers = Sync.toLayer(
  Effect.gen(function* () {
    const log = yield* EventLog
    const access = yield* StoreAccess

    return {
      Pull: ({ storeId, after, live }) =>
        Stream.unwrap(
          Effect.map(owned(access, storeId), (store) =>
            live ? withHeartbeat(log.pull(store, after, true), log.backendId) : log.pull(store, after, false)
          )
        ),
      Push: Effect.fn("Sync.Push")(function* ({ storeId, batch }) {
        yield* Effect.annotateCurrentSpan("events", batch.map((event) => event.name).join(","))
        const ownedStore = yield* owned(access, storeId)
        const head = yield* log.append(ownedStore, batch)

        return { head, backendId: log.backendId }
      })
    }
  })
)

export const layer = RpcServer.layerHttp({ group: Sync, path: "/sync", protocol: "http" }).pipe(
  Layer.provide([handlers, Authentication.rpcLayer, RpcSerialization.layerNdjson])
)
