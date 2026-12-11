import { makeAdapter } from "@livestore/adapter-node"
import { createStore, provideOtel } from "@livestore/livestore"
import type { LiveStoreSchema } from "@livestore/livestore"
import { Effect, Schema } from "effect"
import { schema as liveSchema } from "../src/app/LiveSchema.ts"

const schema: LiveStoreSchema = liveSchema

export const freshStore = createStore({
  schema,
  storeId: "test",
  disableDevtools: true,
  adapter: makeAdapter({ storage: { type: "in-memory" }, clientId: "test" })
}).pipe(provideOtel({}), Effect.orDie)

export const rows = (store: Effect.Success<typeof freshStore>, query: string) =>
  Schema.decodeUnknownSync(Schema.Array(Schema.Record(Schema.String, Schema.Unknown)))(
    store.query({ query, bindValues: {} })
  )

const TableName = Schema.Struct({ name: Schema.String })

export const snapshot = (store: Effect.Success<typeof freshStore>) =>
  Object.fromEntries(
    Schema.decodeUnknownSync(Schema.Array(TableName))(
      store.query({
        query:
          "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE '\\_\\_%' ESCAPE '\\' AND name NOT LIKE 'sqlite%' ORDER BY name",
        bindValues: {}
      })
    ).map(({ name }) => [name, rows(store, `SELECT * FROM ${name} ORDER BY 1, 2`)])
  )

const zeroable = new Set(["transactions_assigned", "transactions_category_months", "transactions_account_months"])

const allZero = (row: Readonly<Record<string, unknown>>) =>
  Object.values(row)
    .filter((value) => typeof value === "number")
    .every((value) => value === 0)

const unseen = (table: string, row: Readonly<Record<string, unknown>>) => {
  if (table === "transactions_schedules") return row["removed"] === 1

  if (table === "configuration_categories") return row["deleted"] === 1

  return zeroable.has(table) && allZero(row)
}

export const meaning = (store: Effect.Success<typeof freshStore>) =>
  Object.fromEntries(
    Object.entries(snapshot(store)).map(([name, found]) => [name, found.filter((row) => !unseen(name, row))])
  )
