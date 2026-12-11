import { Cause, Context, DateTime, Duration, Effect, Exit, Layer, Option, Ref, Schedule, Schema } from "effect"
import { afterTravel } from "./TimeTravel.ts"
import { WorkflowRepo } from "./WorkflowRepo.ts"
import type { Run } from "./WorkflowRepo.ts"

export class Suspended extends Schema.TaggedError<Suspended, { readonly brand: unique symbol }>()("Suspended", {
  key: Schema.String
}) {}

export class RunFailed extends Schema.TaggedError<RunFailed, { readonly brand: unique symbol }>()("RunFailed", {
  reason: Schema.String
}) {}

export type Steps = {
  readonly runId: string
  readonly step: <A, I, E, R>(
    name: string,
    schema: Schema.Codec<A, I>,
    effect: Effect.Effect<A, E, R>
  ) => Effect.Effect<A, E, R>
  readonly waitFor: <A, I>(name: string, key: string, schema: Schema.Codec<A, I>) => Effect.Effect<A, Suspended>
}

export type Workflow<I, IE, E, R> = {
  readonly name: string
  readonly input: Schema.Codec<I, IE>
  readonly body: (input: I, steps: Steps) => Effect.Effect<unknown, E | Suspended, R>
}

export const make = <I, IE, E, R>(
  name: string,
  input: Schema.Codec<I, IE>,
  body: (input: I, steps: Steps) => Effect.Effect<unknown, E | Suspended, R>
): Workflow<I, IE, E, R> => ({ name, input, body })

export type Registered = {
  readonly name: string
  readonly run: (input: string, steps: Steps) => Effect.Effect<void, Suspended | RunFailed>
}

const reasonOf = <E>(cause: Cause.Cause<E>): string => Cause.pretty(cause)

const asRunError = (error: unknown): Suspended | RunFailed =>
  Schema.is(Suspended)(error) ? error : new RunFailed({ reason: reasonOf(Cause.fail(error)) })

export const register = <I, IE, E, R>(workflow: Workflow<I, IE, E, R>, context: Context.Context<R>): Registered => ({
  name: workflow.name,
  run: (input, steps) =>
    Schema.decodeEffect(Schema.fromJsonString(workflow.input))(input).pipe(
      Effect.orDie,
      Effect.flatMap((decoded) => workflow.body(decoded, steps)),
      Effect.asVoid,
      Effect.mapError(asRunError),
      Effect.provideContext(context)
    )
})

const maxAttempts = 8
const backoff = (attempts: number): Duration.Duration => Duration.seconds(30 * 2 ** attempts)

export class Workflows extends Context.Service<
  Workflows,
  {
    start<I, IE, E, R>(workflow: Workflow<I, IE, E, R>, runId: string, input: I): Effect.Effect<void>
    signal<A, I>(key: string, schema: Schema.Codec<A, I>, payload: A): Effect.Effect<void>
    begin<I, IE, E, R>(workflow: Workflow<I, IE, E, R>, runId: string, input: I): Effect.Effect<void>
    deliver<A, I>(key: string, schema: Schema.Codec<A, I>, payload: A): Effect.Effect<void>
    readonly resumeDue: Effect.Effect<number>
    run(runId: string): Effect.Effect<Option.Option<Run>>
  }
>()("sth-life/framework/Workflows") {
  static readonly layer = (registered: ReadonlyArray<Registered>): Layer.Layer<Workflows, never, WorkflowRepo> =>
    Layer.effect(
      Workflows,
      Effect.gen(function* () {
        const repo = yield* WorkflowRepo
        const driving = yield* Ref.make<ReadonlySet<string>>(new Set())
        const now = Effect.map(DateTime.now, DateTime.formatIso)

        const stepsFor = (runId: string): Steps => ({
          runId,
          step: (name, schema, effect) =>
            Effect.flatMap(repo.step(runId, name), (recorded) =>
              Option.match(recorded, {
                onSome: (json) => Schema.decodeEffect(Schema.fromJsonString(schema))(json).pipe(Effect.orDie),
                onNone: () =>
                  Effect.tap(effect, (value) =>
                    Effect.flatMap(
                      Schema.encodeEffect(Schema.fromJsonString(schema))(value).pipe(Effect.orDie),
                      (json) => repo.recordStep(runId, name, json)
                    )
                  )
              })
            ),
          waitFor: Effect.fnUntraced(function* <A, I>(name: string, key: string, schema: Schema.Codec<A, I>) {
            const recorded = yield* repo.step(runId, name)
            const arrived = Option.isSome(recorded) ? recorded : yield* repo.signal(key)

            if (Option.isNone(arrived)) return yield* new Suspended({ key })
            yield* repo.recordStep(runId, name, arrived.value)

            return yield* Schema.decodeEffect(Schema.fromJsonString(schema))(arrived.value).pipe(Effect.orDie)
          })
        })

        const settleFailed = Effect.fnUntraced(function* (run: Run, reason: string) {
          const attempts = run.attempts + 1
          const at = yield* DateTime.now
          const giveUp = attempts >= maxAttempts

          yield* repo.settle(run.id, {
            status: giveUp ? "failed" : "retrying",
            waitingFor: null,
            attempts,
            nextAt: DateTime.formatIso(giveUp ? at : DateTime.addDuration(at, backoff(run.attempts))),
            error: reason
          })
        })

        const driveClaimed = Effect.fn("Workflows.drive")(function* (runId: string) {
          const run = yield* Effect.flatMap(repo.run(runId), Effect.fromOption).pipe(Effect.orDie)

          if (run.status === "done" || run.status === "failed") return
          const workflow = registered.find((each) => each.name === run.workflow)

          if (workflow === undefined)
            return yield* settleFailed({ ...run, attempts: maxAttempts }, `no workflow called ${run.workflow}`)
          const exit = yield* Effect.exit(workflow.run(run.input, stepsFor(run.id)))
          const at = yield* now

          if (Exit.isSuccess(exit))
            return yield* repo.settle(run.id, {
              status: "done",
              waitingFor: null,
              attempts: run.attempts,
              nextAt: at,
              error: null
            })
          const error = Cause.findErrorOption(exit.cause)

          if (Option.isNone(error)) return yield* settleFailed(run, reasonOf(exit.cause))

          if (error.value._tag === "Suspended") return yield* repo.suspend(run.id, error.value.key, at)

          yield* settleFailed(run, error.value.reason)
        })

        const claim = (runId: string) =>
          Ref.modify(driving, (claimed): readonly [boolean, ReadonlySet<string>] =>
            claimed.has(runId) ? [false, claimed] : [true, new Set([...claimed, runId])]
          )

        const release = (runId: string) =>
          Ref.update(driving, (claimed) => new Set([...claimed].filter((each) => each !== runId)))

        const drive = (runId: string) =>
          Effect.acquireUseRelease(
            claim(runId),
            (claimed) => (claimed ? driveClaimed(runId) : Effect.void),
            (claimed) => (claimed ? release(runId) : Effect.void)
          )

        const begin = Effect.fn("Workflows.begin")(function* <I, IE, E, R>(
          workflow: Workflow<I, IE, E, R>,
          runId: string,
          input: I
        ) {
          const json = yield* Schema.encodeEffect(Schema.fromJsonString(workflow.input))(input).pipe(Effect.orDie)
          yield* repo.insert({ id: runId, workflow: workflow.name, input: json, at: yield* now })
        })

        const deliver = Effect.fn("Workflows.deliver")(function* <A, I>(
          key: string,
          schema: Schema.Codec<A, I>,
          payload: A
        ) {
          const json = yield* Schema.encodeEffect(Schema.fromJsonString(schema))(payload).pipe(Effect.orDie)
          const at = yield* now
          yield* repo.recordSignal(key, json, at)
          yield* repo.wake(key, at)
        })

        const signal = Effect.fn("Workflows.signal")(function* <A, I>(
          key: string,
          schema: Schema.Codec<A, I>,
          payload: A
        ) {
          const json = yield* Schema.encodeEffect(Schema.fromJsonString(schema))(payload).pipe(Effect.orDie)
          const receivedAt = yield* now
          yield* repo.recordSignal(key, json, receivedAt)
          const waitingOn = yield* repo.waitingOn(key)
          yield* Effect.forEach(waitingOn, drive, { discard: true })
        })

        const resumeDue = Effect.gen(function* () {
          const checkedAt = yield* now
          const due = yield* repo.due(checkedAt)
          yield* Effect.forEach(due, drive, { discard: true })

          return due.length
        }).pipe(Effect.withSpan("Workflows.resumeDue"))

        const run = Effect.fn("Workflows.run")(function* (runId: string) {
          return yield* repo.run(runId)
        })

        const start = Effect.fn("Workflows.start")(function* <I, IE, E, R>(
          workflow: Workflow<I, IE, E, R>,
          runId: string,
          input: I
        ) {
          yield* begin(workflow, runId, input)
          yield* drive(runId)
        })

        return Workflows.of({ start, signal, begin, deliver, resumeDue, run })
      })
    )

  static readonly worker = (every: Duration.Input = "30 seconds") =>
    Layer.effectDiscard(
      Effect.gen(function* () {
        const workflows = yield* Workflows

        yield* workflows.resumeDue.pipe(Effect.repeat(Schedule.spaced(every)), Effect.forkScoped)
        yield* afterTravel(Effect.asVoid(workflows.resumeDue))
      })
    )
}
