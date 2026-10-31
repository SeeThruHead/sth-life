import { makeWorker } from "@livestore/adapter-web/worker"
import type { LiveStoreSchema } from "@livestore/livestore"
import { rpcSync } from "./SyncTransport.ts"

export const startWorker = (schema: LiveStoreSchema) =>
  makeWorker({
    schema,
    sync: {
      backend: rpcSync(`${globalThis.location.origin}/sync`),
      initialSyncOptions: { _tag: "Blocking", timeout: 10000 }
    }
  })
