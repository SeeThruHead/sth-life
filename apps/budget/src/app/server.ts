import { BunRuntime } from "@effect/platform-bun"
import * as App from "@sth-life/platform/App.ts"
import { definition } from "./Definition.ts"

App.serve(definition).pipe(BunRuntime.runMain)
