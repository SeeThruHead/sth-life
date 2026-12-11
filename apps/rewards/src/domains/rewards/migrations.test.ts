import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { SqlClient } from "effect/sql"
import { Storage } from "../../../test/support.ts"
import { restartFirstDesignRuns } from "./migrations.ts"

const run = (id: string, workflow: string) =>
  Effect.flatMap(
    SqlClient.SqlClient,
    (sql) => sql`
  INSERT INTO framework_workflow_runs (id, workflow, input, status, attempts, next_at, last_error, created_at)
  VALUES (${id}, ${workflow}, '{}', 'done', 2, '2026-10-29T00:54:34.697Z', 'old', '2026-10-29T00:54:30.000Z')
`
  )

const step = (runId: string, name: string, result: string) =>
  Effect.flatMap(
    SqlClient.SqlClient,
    (sql) => sql`
  INSERT INTO framework_workflow_steps (run_id, step, result) VALUES (${runId}, ${name}, ${result})
`
  )

describe("runs saved by the first design of rewards", () => {
  it.effect("start again under the holds design, and runs already in the new shape are left alone", () =>
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient
      yield* run("first", "RewardWeek")
      yield* step("first", "room", '{"month":"2026-10-01","room":false}')
      yield* step("first", "hold", '{"held":false,"note":"there wasn\'t enough in Ready to Assign"}')
      yield* run("held", "RewardWeek")
      yield* step("held", "hold", '{"amount":0,"wishName":null,"note":"no treat was being funded"}')
      yield* run("other", "Other")
      yield* step("other", "hold", '{"held":true}')

      yield* restartFirstDesignRuns

      const runs = yield* sql<{ readonly id: string; readonly status: string; readonly attempts: number }>`
        SELECT id, status, attempts FROM framework_workflow_runs ORDER BY id
      `

      const steps = yield* sql<{ readonly run_id: string; readonly step: string }>`
        SELECT run_id, step FROM framework_workflow_steps ORDER BY run_id, step
      `

      assert.deepStrictEqual(
        runs.map((row) => `${row.id} ${row.status} ${row.attempts}`),
        ["first running 0", "held done 2", "other done 2"]
      )
      assert.deepStrictEqual(
        steps.map((row) => `${row.run_id} ${row.step}`),
        ["held hold", "other hold"]
      )
    }).pipe(Effect.provide(Storage))
  )
})
