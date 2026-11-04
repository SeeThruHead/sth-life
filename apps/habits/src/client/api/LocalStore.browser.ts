import LiveStoreSharedWorker from "@livestore/adapter-web/shared-worker?sharedworker"
import * as BrowserStore from "@sth-life/framework/client/api/LocalStore.browser.ts"
import { schema } from "@sth-life/habits-domain/LiveSchema.ts"
import LiveStoreWorker from "./livestore.worker.ts?worker"

export const layer = BrowserStore.layer({
  schema,
  worker: LiveStoreWorker,
  sharedWorker: LiveStoreSharedWorker
})
