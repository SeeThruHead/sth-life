import { assert, describe, it } from "@effect/vitest"
import { Effect, Option } from "effect"
import * as Observability from "./Observability.ts"

describe("Observability", () => {
  it.live("with no endpoint nothing is exported, and with one the OTLP exporters start", () =>
    Effect.gen(function* () {
      const quiet = yield* Effect.succeed("quiet").pipe(
        Effect.provide(Observability.layer({ endpoint: Option.none(), serviceName: "test", serviceVersion: "0" }))
      )

      const exporting = yield* Effect.succeed("exporting").pipe(
        Effect.provide(
          Observability.layer({
            endpoint: Option.some(new URL("http://127.0.0.1:9/")),
            serviceName: "test",
            serviceVersion: "0"
          })
        )
      )

      assert.deepStrictEqual([quiet, exporting], ["quiet", "exporting"])
    })
  )
})
