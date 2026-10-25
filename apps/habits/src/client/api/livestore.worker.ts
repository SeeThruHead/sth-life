import { startWorker } from "@sth-life/framework/client/api/worker.ts"
import { schema } from "../../app/LiveSchema.ts"

startWorker(schema)
