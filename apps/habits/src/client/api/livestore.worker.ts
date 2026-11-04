import { startWorker } from "@sth-life/framework/client/api/worker.ts"
import { schema } from "@sth-life/habits-domain/LiveSchema.ts"

startWorker(schema)
