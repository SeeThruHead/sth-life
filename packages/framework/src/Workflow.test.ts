import { assert, describe, it } from "@effect/vitest"
import { Context, Effect, Layer, Option, Ref, Schema } from "effect"
import { TestClock } from "effect/testing"
import { atNow } from "../test/support.ts"
import * as Database from "./Database.ts"
import * as Workflow from "./Workflow.ts"
import { Workflows } from "./Workflow.ts"
import { WorkflowRepo, setup } from "./WorkflowRepo.ts"

class Boom extends Schema.TaggedError<Boom, { readonly brand: unique symbol }>()("Boom", { what: Schema.String }) {
  override get message() {
    return this.what
  }
}

type World = {
  readonly holds: number
  readonly paid: ReadonlyArray<string>
  readonly failPays: number
  readonly dieOnPay: boolean
}

class Counters extends Context.Service<Counters, Ref.Ref<World>>()("framework/test/Counters") {}

const counters = Effect.service(Counters)

const reward = Workflow.make(
  "reward-week",
  Schema.Struct({ name: Schema.String }),
  Effect.fnUntraced(function* (input: { readonly name: string }, steps: Workflow.Steps) {
    const world = yield* counters

    const held = yield* steps.step(
      "hold",
      Schema.Finite,
      Ref.modify(world, (now) => [now.holds + 1, { ...now, holds: now.holds + 1 }])
    )

    const score = yield* steps.waitFor("score", `score:${input.name}`, Schema.Finite)
    yield* steps.step(
      "pay",
      Schema.String,
      Effect.gen(function* () {
        const now = yield* Ref.get(world)

        if (now.dieOnPay) return yield* Effect.die("the payer crashed")

        if (now.failPays > 0) {
          yield* Ref.update(world, (state) => ({ ...state, failPays: state.failPays - 1 }))

          return yield* new Boom({ what: "YNAB is busy" })
        }

        const note = `${input.name} ${score === 1 ? "treat" : "saving"} after hold ${held}`
        yield* Ref.update(world, (state) => ({ ...state, paid: [...state.paid, note] }))

        return note
      })
    )
  })
)

const slowHold = Workflow.make(
  "slow-hold",
  Schema.Struct({ name: Schema.String }),
  Effect.fnUntraced(function* (input: { readonly name: string }, steps: Workflow.Steps) {
    const world = yield* counters

    yield* steps.step(
      "hold",
      Schema.Finite,
      Effect.andThen(
        Effect.yieldNow,
        Ref.modify(world, (now) => [now.holds + 1, { ...now, holds: now.holds + 1 }])
      )
    )
    yield* steps.waitFor("score", `score:${input.name}`, Schema.Finite)
  })
)

const fresh: World = { holds: 0, paid: [], failPays: 0, dieOnPay: false }

type Repo = WorkflowRepo["Service"]

const runningWith = (decorate: (repo: Repo) => Repo) =>
  Layer.unwrap(
    Effect.map(Effect.context<Counters>(), (context) =>
      Workflows.layer([Workflow.register(reward, context), Workflow.register(slowHold, context)])
    )
  ).pipe(
    Layer.provideMerge(Layer.effect(WorkflowRepo, Effect.map(Effect.service(WorkflowRepo), decorate))),
    Layer.provide(WorkflowRepo.layer),
    Layer.provideMerge(Layer.effect(Counters, Ref.make(fresh))),
    Layer.provideMerge(Database.layer({ filename: ":memory:", migrations: { "1_workflows": setup } }))
  )

const Running = runningWith((repo) => repo)

const scoreLandsAfterTheRunLooks = (repo: Repo): Repo => ({
  ...repo,
  signal: (key) =>
    Effect.tap(repo.signal(key), (found) =>
      Option.isNone(found)
        ? Effect.andThen(
            repo.recordSignal(key, "1", "2026-10-18T16:00:00.000Z"),
            repo.wake(key, "2026-10-18T16:00:00.000Z")
          )
        : Effect.void
    )
})

const statusOf = (runId: string) =>
  Effect.flatMap(Effect.service(Workflows), (workflows) =>
    Effect.map(
      workflows.run(runId),
      Option.map((run) => [run.status, run.waiting_for, run.attempts, run.last_error])
    )
  )

describe("durable workflows", () => {
  it.effect("a run waits for its signal without redoing finished steps, then finishes once", () =>
    Effect.gen(function* () {
      yield* atNow
      const workflows = yield* Workflows
      const world = yield* counters
      yield* workflows.start(reward, "run-1", { name: "gym" })
      const waiting = yield* statusOf("run-1")
      yield* workflows.start(reward, "run-1", { name: "gym" })
      yield* workflows.signal("score:gym", Schema.Finite, 1)
      yield* workflows.signal("score:gym", Schema.Finite, 0)
      yield* workflows.resumeDue
      yield* workflows.start(reward, "run-1", { name: "gym" })

      assert.deepStrictEqual(waiting, Option.some(["waiting", "score:gym", 0, null]))
      const status = yield* statusOf("run-1")
      assert.deepStrictEqual(status, Option.some(["done", null, 0, null]))
      const state = yield* Ref.get(world)
      assert.deepStrictEqual(state, { ...fresh, holds: 1, paid: ["gym treat after hold 1"] })
      const run = yield* workflows.run("never-started")
      assert.isTrue(Option.isNone(run))
    }).pipe(Effect.provide(Running))
  )

  it.effect("a signal that arrives before the run reaches its wait is kept for it", () =>
    Effect.gen(function* () {
      yield* atNow
      const workflows = yield* Workflows
      yield* workflows.signal("score:read", Schema.Finite, 0.5)
      yield* workflows.start(reward, "run-2", { name: "read" })

      const status = yield* statusOf("run-2")
      assert.deepStrictEqual(status, Option.some(["done", null, 0, null]))
      const counterRef = yield* counters
      assert.deepStrictEqual((yield* Ref.get(counterRef)).paid, ["read saving after hold 1"])
    }).pipe(Effect.provide(Running))
  )

  it.effect("a failed step is retried later with growing waits, and after too many tries the run gives up", () =>
    Effect.gen(function* () {
      yield* atNow
      const workflows = yield* Workflows
      const world = yield* counters
      yield* Ref.update(world, (state) => ({ ...state, failPays: 1 }))
      yield* workflows.signal("score:swim", Schema.Finite, 1)
      yield* workflows.start(reward, "run-3", { name: "swim" })
      const failedOnce = yield* statusOf("run-3")
      const tooSoon = yield* workflows.resumeDue
      yield* TestClock.adjust("31 seconds")
      const resumed = yield* workflows.resumeDue

      yield* Ref.update(world, (state) => ({ ...state, failPays: 99 }))
      yield* workflows.signal("score:bike", Schema.Finite, 1)
      yield* workflows.start(reward, "run-4", { name: "bike" })
      yield* Effect.forEach(
        Array.from({ length: 8 }, (_, attempt) => attempt),
        (attempt) => Effect.andThen(TestClock.adjust(`${30 * 2 ** attempt + 1} seconds`), workflows.resumeDue)
      )

      assert.deepStrictEqual(
        Option.map(failedOnce, ([status, , attempts]) => [status, attempts]),
        Option.some(["retrying", 1])
      )
      assert.include(String(Option.getOrNull(failedOnce)?.[3]), "YNAB is busy")
      assert.deepStrictEqual([tooSoon, resumed], [0, 1])
      const run3Status = yield* statusOf("run-3")
      assert.deepStrictEqual(
        Option.map(run3Status, ([status]) => status),
        Option.some("done")
      )
      const run4Status = yield* statusOf("run-4")
      assert.deepStrictEqual(
        Option.map(run4Status, ([status, , attempts]) => [status, attempts]),
        Option.some(["failed", 8])
      )
      yield* workflows.start(reward, "run-4", { name: "bike" })
      const run4StatusLater = yield* statusOf("run-4")
      assert.deepStrictEqual(
        Option.map(run4StatusLater, ([status]) => status),
        Option.some("failed")
      )
      assert.strictEqual((yield* Ref.get(world)).holds, 2)
    }).pipe(Effect.provide(Running))
  )

  it.effect("a crash inside a step, or a run of a workflow nobody registered, is recorded instead of lost", () =>
    Effect.gen(function* () {
      yield* atNow
      const workflows = yield* Workflows
      const repo = yield* WorkflowRepo
      const counterRef = yield* counters
      yield* Ref.update(counterRef, (state) => ({ ...state, dieOnPay: true }))
      yield* workflows.signal("score:yoga", Schema.Finite, 1)
      yield* workflows.start(reward, "run-5", { name: "yoga" })
      yield* repo.insert({ id: "run-6", workflow: "gone", input: "{}", at: "2026-10-18T16:00:00.000Z" })
      yield* workflows.resumeDue

      const run5Status = yield* statusOf("run-5")
      assert.include(String(Option.getOrNull(run5Status)?.[3]), "the payer crashed")
      const run6Status = yield* statusOf("run-6")
      assert.deepStrictEqual(run6Status, Option.some(["failed", null, 9, "no workflow called gone"]))
      yield* workflows.resumeDue
      const run6StatusLater = yield* statusOf("run-6")
      assert.deepStrictEqual(
        Option.map(run6StatusLater, ([status]) => status),
        Option.some("failed")
      )
    }).pipe(Effect.provide(Running))
  )

  it.effect("inside a transaction a run is only begun and a signal only delivered; the worker drives them later", () =>
    Effect.gen(function* () {
      yield* atNow
      const workflows = yield* Workflows
      yield* workflows.begin(reward, "run-8", { name: "nap" })
      const begun = yield* statusOf("run-8")
      yield* workflows.resumeDue
      yield* workflows.deliver("score:nap", Schema.Finite, 1)
      const woken = yield* statusOf("run-8")
      yield* workflows.deliver("score:nobody", Schema.Finite, 1)
      yield* workflows.resumeDue

      assert.deepStrictEqual(begun, Option.some(["running", null, 0, null]))
      assert.deepStrictEqual(woken, Option.some(["running", null, 0, null]))
      const run8Status = yield* statusOf("run-8")
      assert.deepStrictEqual(
        Option.map(run8Status, ([status]) => status),
        Option.some("done")
      )
    }).pipe(Effect.provide(Running))
  )

  it.effect("a signal delivered between the run looking for it and the run suspending still finishes the run", () =>
    Effect.gen(function* () {
      yield* atNow
      const workflows = yield* Workflows
      yield* workflows.begin(reward, "run-9", { name: "late" })
      yield* workflows.resumeDue
      const afterLook = yield* statusOf("run-9")
      yield* workflows.resumeDue

      assert.deepStrictEqual(afterLook, Option.some(["running", null, 0, null]))
      const status = yield* statusOf("run-9")
      assert.deepStrictEqual(
        Option.map(status, ([each]) => each),
        Option.some("done")
      )
    }).pipe(Effect.provide(runningWith(scoreLandsAfterTheRunLooks)))
  )

  it.effect("two ticks that overlap drive a run once, so a step runs once", () =>
    Effect.gen(function* () {
      yield* atNow
      const workflows = yield* Workflows
      const world = yield* counters
      yield* workflows.begin(slowHold, "run-10", { name: "overlap" })
      yield* Effect.all([workflows.resumeDue, workflows.resumeDue], { concurrency: "unbounded" })

      assert.strictEqual((yield* Ref.get(world)).holds, 1)
      const status = yield* statusOf("run-10")
      assert.deepStrictEqual(status, Option.some(["waiting", "score:overlap", 0, null]))
    }).pipe(Effect.provide(Running))
  )

  it.effect("the worker picks up runs that are due", () =>
    Effect.gen(function* () {
      yield* atNow
      const repo = yield* WorkflowRepo
      yield* workflowsStartedByHand(repo)
      yield* Layer.build(Workflows.worker())
      yield* TestClock.adjust("1 second")

      const run7Status = yield* statusOf("run-7")
      assert.deepStrictEqual(
        Option.map(run7Status, ([status]) => status),
        Option.some("waiting")
      )
    }).pipe(Effect.scoped, Effect.provide(Running))
  )
})

const workflowsStartedByHand = (repo: WorkflowRepo["Service"]) =>
  repo.insert({
    id: "run-7",
    workflow: "reward-week",
    input: JSON.stringify({ name: "walk" }),
    at: "2026-10-18T16:00:00.000Z"
  })
