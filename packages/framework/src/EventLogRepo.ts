import { LiveStoreEvent } from "@livestore/common/schema"
import { Cause, Context, DateTime, Effect, Layer, Schema } from "effect"
import { SqlClient, SqlError, SqlSchema } from "effect/sql"
import { StoreId } from "@sth-life/kernel/Ids.ts"

export class EventLogRepoError extends Schema.TaggedError<EventLogRepoError, { readonly brand: unique symbol }>()(
  "EventLogRepoError",
  { cause: Schema.Defect() }
) {}

const repoError = Effect.mapError(
  (cause: SqlError.SqlError | Schema.SchemaError | Cause.NoSuchElementError) => new EventLogRepoError({ cause })
)

const Row = Schema.Struct({
  seq: Schema.Int,
  parent: Schema.Int,
  name: Schema.String,
  args: Schema.String,
  client_id: Schema.String,
  session_id: Schema.String
})

const Args = Schema.fromJsonString(Schema.Unknown)

const Number = Schema.Struct({ n: Schema.Int })

export type Event = LiveStoreEvent.Global.Encoded

export class EventLogRepo extends Context.Service<
  EventLogRepo,
  {
    head(storeId: StoreId): Effect.Effect<number, EventLogRepoError>
    after(storeId: StoreId, seq: number, limit: number): Effect.Effect<ReadonlyArray<Event>, EventLogRepoError>
    count(storeId: StoreId, after: number): Effect.Effect<number, EventLogRepoError>
    append(storeId: StoreId, batch: ReadonlyArray<Event>, now: DateTime.Utc): Effect.Effect<void, EventLogRepoError>
    readonly backendId: Effect.Effect<string, EventLogRepoError>
    storesWith(name: string): Effect.Effect<ReadonlyArray<StoreId>, EventLogRepoError>
  }
>()("sth-life/framework/EventLogRepo") {
  static readonly layer: Layer.Layer<EventLogRepo, never, SqlClient.SqlClient> = Layer.effect(
    EventLogRepo,
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient

      const ownTransaction = <A, E>(effect: Effect.Effect<A, E>): Effect.Effect<A, E> =>
        Effect.updateContext(effect, (context: Context.Context<never>) => Context.omit(sql.transactionService)(context))

      const decodeArgs = Schema.decodeEffect(Args)
      const decodeEvent = Schema.decodeUnknownEffect(LiveStoreEvent.Global.Encoded)
      const encodeArgs = Schema.encodeEffect(Args)

      const rows = SqlSchema.findAll({
        Request: Schema.Struct({ storeId: StoreId, after: Schema.Int, limit: Schema.Int }),
        Result: Row,
        execute: ({ storeId, after, limit }) =>
          sql`SELECT seq, parent, name, args, client_id, session_id FROM framework_events WHERE store_id = ${storeId} AND seq > ${after} ORDER BY seq LIMIT ${limit}`
      })

      const headOf = SqlSchema.findOne({
        Request: StoreId,
        Result: Number,
        execute: (storeId) => sql`SELECT COALESCE(MAX(seq), 0) AS n FROM framework_events WHERE store_id = ${storeId}`
      })

      const countOf = SqlSchema.findOne({
        Request: Schema.Struct({ storeId: StoreId, after: Schema.Int }),
        Result: Number,
        execute: ({ storeId, after }) =>
          sql`SELECT COUNT(*) AS n FROM framework_events WHERE store_id = ${storeId} AND seq > ${after}`
      })

      const storesNamed = SqlSchema.findAll({
        Request: Schema.String,
        Result: Schema.Struct({ store_id: StoreId }),
        execute: (name) => sql`SELECT DISTINCT store_id FROM framework_events WHERE name = ${name} ORDER BY store_id`
      })

      const storesWith = Effect.fn("EventLogRepo.storesWith")(function* (name: string) {
        return (yield* storesNamed(name)).map((row) => row.store_id)
      }, repoError)

      const backendOf = SqlSchema.findOne({
        Request: Schema.Undefined,
        Result: Schema.Struct({ id: Schema.String }),
        execute: () => sql`SELECT id FROM framework_backend LIMIT 1`
      })

      const toEvent = Effect.fnUntraced(function* (row: typeof Row.Type) {
        return yield* decodeEvent({
          name: row.name,
          args: yield* decodeArgs(row.args),
          seqNum: row.seq,
          parentSeqNum: row.parent,
          clientId: row.client_id,
          sessionId: row.session_id
        })
      })

      const head = Effect.fn("EventLogRepo.head")(function* (storeId: StoreId) {
        return (yield* headOf(storeId)).n
      }, repoError)

      const after = Effect.fn("EventLogRepo.after")(function* (storeId: StoreId, seq: number, limit: number) {
        const found = yield* rows({ storeId, after: seq, limit })

        return yield* Effect.forEach(found, toEvent)
      }, repoError)

      const count = Effect.fn("EventLogRepo.count")(function* (storeId: StoreId, seq: number) {
        return (yield* countOf({ storeId, after: seq })).n
      }, repoError)

      const insert = Effect.fnUntraced(function* (storeId: StoreId, event: Event, at: string) {
        const args = yield* encodeArgs(event.args)

        yield* sql`
          INSERT INTO framework_events (store_id, seq, parent, name, args, client_id, session_id, recorded_at)
          VALUES (${storeId}, ${event.seqNum}, ${event.parentSeqNum}, ${event.name}, ${args}, ${event.clientId}, ${event.sessionId}, ${at})
        `
      })

      const append = Effect.fn("EventLogRepo.append")(
        function* (storeId: StoreId, batch: ReadonlyArray<Event>, now: DateTime.Utc) {
          const at = DateTime.formatIso(now)

          yield* sql.withTransaction(Effect.forEach(batch, (event) => insert(storeId, event, at), { discard: true }))
        },
        repoError,
        ownTransaction
      )

      const backendId = Effect.gen(function* () {
        yield* sql`INSERT INTO framework_backend (id) SELECT lower(hex(randomblob(16))) WHERE NOT EXISTS (SELECT 1 FROM framework_backend)`

        return (yield* backendOf(undefined)).id
      }).pipe(repoError, Effect.withSpan("EventLogRepo.backendId"))

      return EventLogRepo.of({ head, after, count, append, backendId, storesWith })
    })
  )
}
