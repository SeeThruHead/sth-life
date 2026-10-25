import LiveStoreSharedWorker from "@livestore/adapter-web/shared-worker?sharedworker"
import * as BrowserStore from "@sth-life/framework/client/api/LocalStore.browser.ts"
import { schema } from "../../app/LiveSchema.ts"
import LiveStoreWorker from "./livestore.worker.ts?worker"

export const layer = BrowserStore.layer({
  schema,
  tables: [],
  worker: LiveStoreWorker,
  sharedWorker: LiveStoreSharedWorker
})
