import { Schema } from "effect"
import * as Backup from "./Backup.ts"

const Value = Schema.Union([Schema.String, Schema.Finite, Schema.Null])

export const Rows = Schema.Array(Schema.Array(Value))

const Table = Schema.Struct({
  columns: Schema.Array(Schema.String),
  rows: Rows
})

export const SnapshotV1 = Schema.Struct({
  migrations: Schema.Array(Schema.String),
  tables: Schema.Record(Schema.String, Table)
})

export type Contents = typeof SnapshotV1.Type

export const Restored = Schema.Struct({ tables: Schema.Int, rows: Schema.Int })

export type Restored = typeof Restored.Type

export const formatOf = (app: string) => Backup.format(`${app} database`, SnapshotV1)

export const summaryOf = (contents: Contents) => ({
  tables: Object.keys(contents.tables).length,
  rows: Object.values(contents.tables).reduce((total, table) => total + table.rows.length, 0)
})
