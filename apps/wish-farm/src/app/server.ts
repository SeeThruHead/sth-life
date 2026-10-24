import { BunRuntime } from "@effect/platform-bun"
import { Layer } from "effect"
import * as App from "@sth-life/platform/App.ts"
import { definition } from "./Definition.ts"

Layer.launch(App.alone(definition)).pipe(BunRuntime.runMain)
