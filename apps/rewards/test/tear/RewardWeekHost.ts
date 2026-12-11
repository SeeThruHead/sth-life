import { host } from "@anomaly/tear/mbt"
import { EffectHostScheduler } from "@anomaly/tear/host/effect"
import { Context, Effect, Exit, Layer, Option, Ref, Schema, Scope, Semaphore } from "effect"
import { Person } from "@sth-life/framework/Internal.ts"
import { Workflows } from "@sth-life/framework/Workflow.ts"
import { WorkflowRepo } from "@sth-life/framework/WorkflowRepo.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { Cents, RewardId } from "@sth-life/rewards-contract/Rewards.ts"
import { scoreKey } from "../../src/domains/rewards/Week.ts"
import { scored } from "../../src/features/rewards/scores.ts"
import { rewardWeek } from "../../src/features/rewards/week.ts"
import { calm, servicesFor, type World } from "../support.ts"

export type Act = { readonly op: "begin" } | { readonly op: "tick" } | { readonly op: "scored"; readonly score: number }

export type RunView = { readonly status: string; readonly waitingFor: string | null }

export type Snap = {
  readonly run: RunView | null
  readonly scoreArrived: boolean
  readonly calls: ReadonlyArray<string>
}

export type Ticks = "one worker" | "overlapping"

const person = Schema.decodeSync(Person)("person-1")

const habitId = "habit-1"

const week = Schema.decodeSync(Day)("2026-10-26")

export const runId = "run-1"

const input = {
  rewardId: Schema.decodeSync(RewardId)("0199e3a0-0000-7000-8000-000000000001"),
  person,
  habitId,
  week,
  amount: Schema.decodeSync(Cents)(500)
}

export const key = scoreKey(person, habitId, week)

class Calls extends Context.Service<Calls, Ref.Ref<World>>()("tear/Calls") {}

const rewardsWorld = Layer.effect(Calls, Ref.make(calm))

const services = Layer.unwrap(Effect.map(Calls, (world) => servicesFor(world))).pipe(Layer.provideMerge(rewardsWorld))

type Services = typeof services extends Layer.Layer<infer A, infer _E, infer _R> ? A : never

type App = {
  readonly scheduler: EffectHostScheduler
  readonly scope: Scope.Closeable
  readonly context: Context.Context<Services>
  readonly worker: Semaphore.Semaphore
}

const tick = Effect.flatMap(Workflows, (workflows) => workflows.resumeDue)

const perform = (action: Act, worker: Semaphore.Semaphore) => {
  if (action.op === "begin") return Effect.flatMap(Workflows, (workflows) => workflows.begin(rewardWeek, runId, input))

  if (action.op === "tick") return tick.pipe(worker.withPermits(1))

  return scored({ person, habitId, habitName: "Read", week, score: action.score })
}

const runView = Effect.map(
  Effect.flatMap(Workflows, (workflows) => workflows.run(runId)),
  Option.match({
    onNone: () => null,
    onSome: (run): RunView => ({ status: run.status, waitingFor: run.waiting_for })
  })
)

const snapshot = Effect.all({
  run: runView,
  scoreArrived: Effect.map(
    Effect.flatMap(WorkflowRepo, (repo) => repo.signal(key)),
    Option.isSome
  ),
  calls: Effect.map(Effect.flatMap(Calls, Ref.get), (world) => world.calls)
})

const runIn = <A, E>(app: App, effect: Effect.Effect<A, E, Services>) =>
  app.scheduler.run(Effect.provideContext(effect, app.context))

const workerPermits = (ticks: Ticks) => (ticks === "one worker" ? 1 : 2)

export type Model = { readonly ticks: Ticks; readonly opsBeforeYield: number }

export const rewardWeekHost = ({ ticks, opsBeforeYield }: Model) =>
  host<App, Act, null, Snap>({
    async open() {
      const scheduler = new EffectHostScheduler({ maxOpsBeforeYield: opsBeforeYield, settleHorizonMs: 0 })
      const scope = await scheduler.run(Scope.make())
      const context = await scheduler.run(Layer.buildWithScope(services, scope).pipe(Effect.orDie))
      const worker = await scheduler.run(Semaphore.make(workerPermits(ticks)))

      return { scheduler, scope, context, worker }
    },
    act: (app, action) => runIn(app, perform(action, app.worker).pipe(Effect.orDie, Effect.as(null))),
    observe: (app) => runIn(app, snapshot),
    scheduler: (app) => app.scheduler,
    close: (app) => app.scheduler.run(Scope.close(app.scope, Exit.void))
  })
