import { assert, describe, it } from "@effect/vitest"
import { Message, Request, fileName, hrefOf, initial, update } from "./AdminBackup.ts"
import type { State } from "./AdminBackup.ts"

const summary = { tables: 12, rows: 340 }

describe("the admin backup section", () => {
  it("shows only to an admin", () => {
    assert.deepStrictEqual(update(initial, Message.GotStatus({ admin: true })).state, { _tag: "Idle" })
    assert.deepStrictEqual(update(initial, Message.GotStatus({ admin: false })).state, { _tag: "Hidden" })
  })

  it("backing up asks for the file and then offers it to save", () => {
    const pressed = update({ _tag: "Idle" }, Message.PressedBackUp())
    const ready = update(pressed.state, Message.GotBackup({ href: "data:x", fileName: "habits-backup.json" }))

    assert.deepStrictEqual(pressed, { state: { _tag: "Preparing" }, request: Request.BackUp() })
    assert.deepStrictEqual(ready.state, { _tag: "Ready", href: "data:x", fileName: "habits-backup.json" })
  })

  it("restoring reads a chosen file, shows what's in it, and only restores once confirmed", () => {
    const chosen = update({ _tag: "Idle" }, Message.PressedRestore())
    const confirming = update(chosen.state, Message.GotFile({ file: "{}", summary }))
    const restoring = update(confirming.state, Message.ConfirmedRestore())

    assert.deepStrictEqual(chosen.request, Request.Choose())
    assert.deepStrictEqual(confirming.state, { _tag: "Confirming", file: "{}", summary })
    assert.deepStrictEqual(restoring, { state: { _tag: "Restoring" }, request: Request.Restore({ file: "{}" }) })
    assert.deepStrictEqual(update(restoring.state, Message.Restored()).state, { _tag: "Restored" })
  })

  it("cancelling, a failure, or confirming with nothing chosen restore nothing", () => {
    const confirming: State = { _tag: "Confirming", file: "{}", summary }

    assert.deepStrictEqual(update(confirming, Message.CancelledRestore()), { state: { _tag: "Idle" } })
    assert.deepStrictEqual(update(confirming, Message.Failed({ reason: "That file isn't a backup" })).state, {
      _tag: "Failed",
      reason: "That file isn't a backup"
    })
    assert.deepStrictEqual(update({ _tag: "Idle" }, Message.ConfirmedRestore()), { state: { _tag: "Idle" } })
  })

  it("names the file after the app, and offers it as a JSON download", () => {
    assert.strictEqual(fileName("habits"), "habits-backup.json")
    assert.strictEqual(hrefOf('{"a":1}'), "data:application/json;charset=utf-8,%7B%22a%22%3A1%7D")
  })
})
