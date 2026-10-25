import { State, makeSchema } from "@livestore/livestore"
import * as Configuration from "../domains/configuration/Events.ts"
import * as Transactions from "../domains/transactions/Events.ts"

export const events = { ...Configuration.events, ...Transactions.events }

export const schema = makeSchema({
  events,
  state: State.SQLite.makeState({
    tables: { ...Configuration.tables, ...Transactions.tables },
    materializers: { ...Configuration.materializers, ...Transactions.materializers }
  })
})

export type LiveSchema = typeof schema
