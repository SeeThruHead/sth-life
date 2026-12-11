import { Context, Effect, Layer, Option, Schema } from "effect"
import { SqlClient, SqlSchema } from "effect/sql"

export const setup = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient

  yield* sql`
    CREATE TABLE framework_workflow_runs (
      id TEXT PRIMARY KEY,
      workflow TEXT NOT NULL,
      input TEXT NOT NULL,
      status TEXT NOT NULL,
      waiting_for TEXT,
      attempts INTEGER NOT NULL DEFAULT 0,
      next_at TEXT NOT NULL,
      last_error TEXT,
      created_at TEXT NOT NULL
    )
  `
  yield* sql`CREATE INDEX framework_workflow_runs_waiting ON framework_workflow_runs (waiting_for)`
  yield* sql`
    CREATE TABLE framework_workflow_steps (
      run_id TEXT NOT NULL,
      step TEXT NOT NULL,
      result TEXT NOT NULL,
      PRIMARY KEY (run_id, step)
    )
  `
  yield* sql`
    CREATE TABLE framework_workflow_signals (
      key TEXT PRIMARY KEY,
      payload TEXT NOT NULL,
      at TEXT NOT NULL
    )
  `
})

export const RunStatus = Schema.Literals(["running", "waiting", "retrying", "done", "failed"])

export type RunStatus = typeof RunStatus.Type

export const Run = Schema.Struct({
  id: Schema.String,
  workflow: Schema.String,
  input: Schema.String,
  status: RunStatus,
  waiting_for: Schema.NullOr(Schema.String),
  attempts: Schema.Int,
  last_error: Schema.NullOr(Schema.String)
})

export type Run = typeof Run.Type

const Ids = Schema.Struct({ id: Schema.String })

export class WorkflowRepo extends Context.Service<
  WorkflowRepo,
  {
    run(id: string): Effect.Effect<Option.Option<Run>>
    insert(run: {
      readonly id: string
      readonly workflow: string
      readonly input: string
      readonly at: string
    }): Effect.Effect<void>
    step(runId: string, step: string): Effect.Effect<Option.Option<string>>
    recordStep(runId: string, step: string, result: string): Effect.Effect<void>
    signal(key: string): Effect.Effect<Option.Option<string>>
    recordSignal(key: string, payload: string, at: string): Effect.Effect<void>
    waitingOn(key: string): Effect.Effect<ReadonlyArray<string>>
    wake(key: string, at: string): Effect.Effect<void>
    suspend(id: string, key: string, at: string): Effect.Effect<void>
    due(now: string): Effect.Effect<ReadonlyArray<string>>
    settle(
      id: string,
      outcome: {
        readonly status: RunStatus
        readonly waitingFor: string | null
        readonly attempts: number
        readonly nextAt: string
        readonly error: string | null
      }
    ): Effect.Effect<void>
  }
>()("sth-life/framework/WorkflowRepo") {
  static readonly layer: Layer.Layer<WorkflowRepo, never, SqlClient.SqlClient> = Layer.effect(
    WorkflowRepo,
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient

      const findRun = SqlSchema.findOneOption({
        Request: Schema.String,
        Result: Run,
        execute: (id) => sql`SELECT * FROM framework_workflow_runs WHERE id = ${id}`
      })

      const findStep = SqlSchema.findOneOption({
        Request: Schema.Struct({ runId: Schema.String, step: Schema.String }),
        Result: Schema.Struct({ result: Schema.String }),
        execute: (key) =>
          sql`SELECT result FROM framework_workflow_steps WHERE run_id = ${key.runId} AND step = ${key.step}`
      })

      const findSignal = SqlSchema.findOneOption({
        Request: Schema.String,
        Result: Schema.Struct({ payload: Schema.String }),
        execute: (key) => sql`SELECT payload FROM framework_workflow_signals WHERE key = ${key}`
      })

      const waiting = SqlSchema.findAll({
        Request: Schema.String,
        Result: Ids,
        execute: (key) =>
          sql`SELECT id FROM framework_workflow_runs WHERE status = 'waiting' AND waiting_for = ${key} ORDER BY created_at`
      })

      const dueRuns = SqlSchema.findAll({
        Request: Schema.String,
        Result: Ids,
        execute: (now) =>
          sql`SELECT id FROM framework_workflow_runs
              WHERE status IN ('running', 'retrying') AND next_at <= ${now} ORDER BY next_at`
      })

      const run = Effect.fn("WorkflowRepo.run")(function* (id: string) {
        return yield* findRun(id)
      }, Effect.orDie)

      const insert = Effect.fn("WorkflowRepo.insert")(function* (entry: {
        readonly id: string
        readonly workflow: string
        readonly input: string
        readonly at: string
      }) {
        yield* sql`
          INSERT INTO framework_workflow_runs (id, workflow, input, status, next_at, created_at)
          VALUES (${entry.id}, ${entry.workflow}, ${entry.input}, 'running', ${entry.at}, ${entry.at})
          ON CONFLICT (id) DO NOTHING
        `
      }, Effect.orDie)

      const step = Effect.fn("WorkflowRepo.step")(function* (runId: string, name: string) {
        const stored = yield* findStep({ runId, step: name })

        return Option.map(stored, (found) => found.result)
      }, Effect.orDie)

      const recordStep = Effect.fn("WorkflowRepo.recordStep")(function* (runId: string, name: string, result: string) {
        yield* sql`
          INSERT INTO framework_workflow_steps (run_id, step, result) VALUES (${runId}, ${name}, ${result})
          ON CONFLICT (run_id, step) DO NOTHING
        `
      }, Effect.orDie)

      const signal = Effect.fn("WorkflowRepo.signal")(function* (key: string) {
        const stored = yield* findSignal(key)

        return Option.map(stored, (found) => found.payload)
      }, Effect.orDie)

      const recordSignal = Effect.fn("WorkflowRepo.recordSignal")(function* (key: string, payload: string, at: string) {
        yield* sql`
          INSERT INTO framework_workflow_signals (key, payload, at) VALUES (${key}, ${payload}, ${at})
          ON CONFLICT (key) DO NOTHING
        `
      }, Effect.orDie)

      const waitingOn = Effect.fn("WorkflowRepo.waitingOn")(function* (key: string) {
        return (yield* waiting(key)).map((row) => row.id)
      }, Effect.orDie)

      const wake = Effect.fn("WorkflowRepo.wake")(function* (key: string, at: string) {
        yield* sql`
          UPDATE framework_workflow_runs SET status = 'running', waiting_for = NULL, next_at = ${at}
          WHERE status = 'waiting' AND waiting_for = ${key}
        `
      }, Effect.orDie)

      const suspend = Effect.fn("WorkflowRepo.suspend")(function* (id: string, key: string, at: string) {
        yield* sql`
          UPDATE framework_workflow_runs
          SET status = CASE WHEN EXISTS (SELECT 1 FROM framework_workflow_signals WHERE key = ${key})
                         THEN 'running' ELSE 'waiting' END,
              waiting_for = CASE WHEN EXISTS (SELECT 1 FROM framework_workflow_signals WHERE key = ${key})
                              THEN NULL ELSE ${key} END,
              next_at = ${at}, last_error = NULL
          WHERE id = ${id}
        `
      }, Effect.orDie)

      const due = Effect.fn("WorkflowRepo.due")(function* (now: string) {
        return (yield* dueRuns(now)).map((row) => row.id)
      }, Effect.orDie)

      const settle = Effect.fn("WorkflowRepo.settle")(function* (
        id: string,
        outcome: {
          readonly status: RunStatus
          readonly waitingFor: string | null
          readonly attempts: number
          readonly nextAt: string
          readonly error: string | null
        }
      ) {
        yield* sql`
          UPDATE framework_workflow_runs
          SET status = ${outcome.status}, waiting_for = ${outcome.waitingFor}, attempts = ${outcome.attempts},
              next_at = ${outcome.nextAt}, last_error = ${outcome.error}
          WHERE id = ${id}
        `
      }, Effect.orDie)

      return WorkflowRepo.of({
        run,
        insert,
        step,
        recordStep,
        signal,
        recordSignal,
        waitingOn,
        wake,
        suspend,
        due,
        settle
      })
    })
  )
}
