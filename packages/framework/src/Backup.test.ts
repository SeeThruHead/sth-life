import { assert, describe, it } from "@effect/vitest"
import { Effect, Schema } from "effect"
import * as Backup from "./Backup.ts"

const V1 = Schema.Struct({ notes: Schema.Array(Schema.String) })
const V2 = Schema.Struct({ notes: Schema.Array(Schema.Struct({ text: Schema.String, pinned: Schema.Boolean })) })

const V3 = Schema.Struct({
  notes: Schema.Array(Schema.Struct({ text: Schema.String, pinned: Schema.Boolean })),
  owner: Schema.String
})

const first = Backup.format("notes", V1)
const second = first.next(V2, (v1) => ({ notes: v1.notes.map((text) => ({ text, pinned: false })) }))
const third = second.next(V3, (v2) => ({ ...v2, owner: "unknown" }))

const fileOf = (format: { readonly app: string; readonly version: number }, data: unknown) =>
  JSON.stringify({
    format: `sth-life/${format.app}`,
    version: format.version,
    exportedAt: "2026-10-24T12:00:00Z",
    data
  })

describe("backup formats", () => {
  it.effect("writes a file naming the app, the format version and when it was made, and reads it back", () =>
    Effect.gen(function* () {
      const file = yield* third.write(
        { notes: [{ text: "milk", pinned: true }], owner: "shane" },
        "2026-10-24T12:00:00Z"
      )

      assert.deepStrictEqual(JSON.parse(file), {
        format: "sth-life/notes",
        version: 3,
        exportedAt: "2026-10-24T12:00:00Z",
        data: { notes: [{ text: "milk", pinned: true }], owner: "shane" }
      })
      const restored = yield* third.read(file)
      assert.deepStrictEqual(restored, { notes: [{ text: "milk", pinned: true }], owner: "shane" })
      const readable = yield* third.write({ notes: [], owner: "shane" }, "2026-10-24T12:00:00Z", { readable: true })
      assert.include(readable, '\n  "format": "sth-life/notes"')
    })
  )

  it.effect("reads every version ever released, upgrading old files one version at a time", () =>
    Effect.gen(function* () {
      const fromFirst = yield* third.read(fileOf(first, { notes: ["milk"] }))
      assert.deepStrictEqual(fromFirst, {
        notes: [{ text: "milk", pinned: false }],
        owner: "unknown"
      })
      const fromSecond = yield* third.read(fileOf(second, { notes: [{ text: "eggs", pinned: true }] }))
      assert.deepStrictEqual(fromSecond, {
        notes: [{ text: "eggs", pinned: true }],
        owner: "unknown"
      })
    })
  )

  it.effect.each([
    ["not JSON", "this is not a backup", "That file isn't a backup"],
    [
      "another app's file",
      JSON.stringify({ format: "sth-life/habits", version: 1, exportedAt: "x", data: {} }),
      "That backup is from habits, not notes"
    ],
    [
      "a newer version",
      JSON.stringify({ format: "sth-life/notes", version: 9, exportedAt: "x", data: {} }),
      "That backup is format 9, newer than this version of notes reads (up to 3); update the app first"
    ],
    [
      "damaged data",
      JSON.stringify({ format: "sth-life/notes", version: 1, exportedAt: "x", data: { notes: [5] } }),
      "That backup's contents don't match format 1"
    ]
  ] as const)("refuses %s, saying why", ([, file, reason]) =>
    Effect.flip(third.read(file)).pipe(
      Effect.map((error) => assert.deepStrictEqual([error.reason, error.message], [reason, reason]))
    )
  )
})
