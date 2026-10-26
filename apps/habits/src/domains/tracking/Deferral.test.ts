import { assert, describe, it } from "@effect/vitest"
import { Day } from "@sth-life/kernel/Day.ts"
import { HabitId } from "../../kernel/Ids.ts"
import { CantDefer, NothingDeferred } from "./Deferral.ts"

const habitId = HabitId.make("01900000-0000-7000-8000-0000000000c1")
const forDay = Day.make("2026-10-18")

describe("deferral", () => {
  it("says in plain words why a habit can't be put off", () => {
    const why = (reason: CantDefer["reason"]) => new CantDefer({ habitId, forDay, reason }).message

    assert.strictEqual(why("Avoided"), "A habit you're avoiding can't be put off")
    assert.strictEqual(why("AlreadyDeferred"), "It's already put off today")
    assert.strictEqual(why("Done"), "It's already done today")
    assert.strictEqual(why("NotDue"), "It isn't due today, so there's nothing to put off")
    assert.strictEqual(why("NoDayLeft"), "There's no other day left this week to move it to")
    assert.strictEqual(new NothingDeferred({ habitId, forDay }).message, "That habit wasn't put off that day")
  })
})
