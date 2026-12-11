import { assert, describe, it } from "@effect/vitest"
import { Context, Effect, Exit, Layer, Option, Ref, Schema } from "effect"
import type { Tracer } from "effect"
import { SqlClient } from "effect/sql"
import { asSomeone, atNow, breakTable, Infrastructure, someone } from "../test/support.ts"
import * as Action from "./Action.ts"
import * as Handler from "./Handler.ts"
import { defineTopic, deliverer, Outbox } from "./Outbox.ts"
import { OutboxRepo } from "./OutboxRepo.ts"

class ProbeFailed extends Schema.TaggedError<ProbeFailed, { readonly brand: unique symbol }>()("ProbeFailed", {}) {}

const Greeting = defineTopic("test.greeting", Schema.Struct({ to: Schema.String }))

const Probe = Action.command("Probe", {
  description: "Writes a note, queues a greeting, then fails if asked to.",
  input: { name: Schema.String, fail: Schema.Boolean },
  success: Schema.Void,
  error: ProbeFailed
})

class Seen extends Context.Service<Seen, Ref.Ref<Option.Option<Tracer.AnySpan>>>()("test/Seen") {
  static readonly layer = Layer.effect(Seen, Ref.make(Option.none<Tracer.AnySpan>()))
}

const probe = Handler.make(
  Probe,
  Effect.fnUntraced(function* (input) {
    const sql = yield* SqlClient.SqlClient
    const outbox = yield* Outbox
    const seen = yield* Seen

    yield* Effect.currentSpan.pipe(
      Effect.flatMap((span) => Ref.set(seen, span.parent)),
      Effect.ignore
    )
    yield* sql`INSERT INTO probe_notes (name) VALUES (${input.name})`.pipe(Effect.orDie)
    yield* outbox.enqueue(Greeting, { to: input.name })

    if (input.fail) return yield* new ProbeFailed()
  })
)

const Prepared = Action.command("Prepared", {
  description: "Fetches a name outside the transaction, then writes it inside one.",
  input: { name: Schema.String, fail: Schema.Boolean },
  success: Schema.String,
  error: ProbeFailed
})

const prepared = Handler.prepared(
  Prepared,
  Effect.fnUntraced(function* (input) {
    if (input.fail) return yield* new ProbeFailed()

    return `${input.name}!`
  }),
  Effect.fnUntraced(function* (_input, fetched: string) {
    const sql = yield* SqlClient.SqlClient
    yield* sql`INSERT INTO probe_notes (name) VALUES (${fetched})`.pipe(Effect.orDie)

    return fetched
  })
)

class Delivered extends Context.Service<Delivered, Ref.Ref<ReadonlyArray<string>>>()("test/Delivered") {
  static readonly layer = Layer.effect(Delivered, Ref.make<ReadonlyArray<string>>([]))
}

const RecordingOutbox = Layer.unwrap(
  Effect.gen(function* () {
    const delivered = yield* Delivered

    return Outbox.layer([deliverer(Greeting, (payload) => Ref.update(delivered, (all) => [...all, payload.to]))])
  })
).pipe(Layer.provide(OutboxRepo.layer))

const ProbeTable = Layer.effectDiscard(
  Effect.flatMap(SqlClient.SqlClient, (sql) => sql`CREATE TABLE probe_notes (name TEXT NOT NULL)`.pipe(Effect.orDie))
)

const TestLayer = RecordingOutbox.pipe(
  Layer.provideMerge(Delivered.layer),
  Layer.provideMerge(Seen.layer),
  Layer.provideMerge(ProbeTable),
  Layer.provideMerge(Infrastructure)
)

const actionSpan = Effect.gen(function* () {
  const seen = yield* Seen
  const span = yield* Ref.get(seen)

  if (Option.isNone(span) || span.value._tag !== "Span") return yield* Effect.die("the action ran without a span")

  return Object.fromEntries(span.value.attributes)
})

const count = Effect.fnUntraced(function* (table: "probe_notes" | "framework_outbox") {
  const sql = yield* SqlClient.SqlClient
  const rows = yield* sql<{ readonly n: number }>`SELECT count(*) AS n FROM ${sql(table)}`

  return rows[0]?.n ?? 0
})

describe("Handler.make", () => {
  it.effect("names the action span and records who ran it, what they sent and that it worked", () =>
    Effect.gen(function* () {
      yield* atNow

      yield* asSomeone(probe.run({ name: "Fitness", fail: false }))

      const spanAttributes = yield* actionSpan
      assert.deepInclude(spanAttributes, {
        action: "Probe",
        "action.kind": "command",
        "user.id": someone.userId,
        "input.name": "Fitness",
        "input.fail": false,
        outcome: "ok"
      })
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("records a refused action as rejected, with the error's tag, and rolls back every write", () =>
    Effect.gen(function* () {
      yield* atNow

      const error = yield* asSomeone(probe.run({ name: "Fitness", fail: true })).pipe(Effect.flip)

      assert.strictEqual(error._tag, "ProbeFailed")
      const spanAttributes = yield* actionSpan
      assert.deepInclude(spanAttributes, { outcome: "rejected", "error.tag": "ProbeFailed" })
      const notes = yield* count("probe_notes")
      assert.strictEqual(notes, 0)
      const outboxRows = yield* count("framework_outbox")
      assert.strictEqual(outboxRows, 0)
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("commits writes and outbox rows together, and delivers after commit", () =>
    Effect.gen(function* () {
      yield* atNow
      const outbox = yield* Outbox
      const delivered = yield* Delivered

      yield* asSomeone(probe.run({ name: "Fitness", fail: false }))

      const notes = yield* count("probe_notes")
      assert.strictEqual(notes, 1)
      const deliveredBefore = yield* Ref.get(delivered)
      assert.deepStrictEqual(deliveredBefore, [])
      const firstSweep = yield* outbox.deliverDue
      assert.strictEqual(firstSweep, 1)
      const deliveredAfter = yield* Ref.get(delivered)
      assert.deepStrictEqual(deliveredAfter, ["Fitness"])
      const secondSweep = yield* outbox.deliverDue
      assert.strictEqual(secondSweep, 0)
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("rolls back the handler's writes when its outbox row can't be stored", () =>
    Effect.gen(function* () {
      yield* atNow
      yield* breakTable("framework_outbox")

      const exit = yield* asSomeone(probe.run({ name: "Fitness", fail: false })).pipe(Effect.exit)

      assert.isTrue(Exit.hasDies(exit))
      const notes = yield* count("probe_notes")
      assert.strictEqual(notes, 0)
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("turns a database fault outside a handler into a defect, not a user error", () =>
    Effect.gen(function* () {
      yield* breakTable("probe_notes")
      const sql = yield* SqlClient.SqlClient

      const exit = yield* Handler.transaction(sql`SELECT * FROM probe_notes`).pipe(Effect.exit)

      assert.isTrue(Exit.hasDies(exit))
    }).pipe(Effect.provide(TestLayer))
  )
})

describe("Handler.prepared", () => {
  it.effect("runs the prepare step before the transaction and hands its result to the body", () =>
    Effect.gen(function* () {
      yield* atNow
      const result = yield* asSomeone(prepared.run({ name: "Budget", fail: false }))

      assert.strictEqual(result, "Budget!")
      const notes = yield* count("probe_notes")
      assert.strictEqual(notes, 1)
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("a failed prepare step writes nothing and is the action's error", () =>
    Effect.gen(function* () {
      yield* atNow
      const error = yield* asSomeone(prepared.run({ name: "Budget", fail: true })).pipe(Effect.flip)

      assert.strictEqual(error._tag, "ProbeFailed")
      const notes = yield* count("probe_notes")
      assert.strictEqual(notes, 0)
    }).pipe(Effect.provide(TestLayer))
  )
})
