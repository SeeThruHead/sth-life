import { assert, describe, it } from "@effect/vitest"
import { Schema } from "effect"
import { HabitWeekScored, WeekScore, isPerfect, publisher } from "./Events.ts"

describe("what Habits publishes", () => {
  it("a habit's week is scored from 0 to 1 under a stable name, and only a full 1 is perfect", () => {
    assert.strictEqual(HabitWeekScored.name, "v1.HabitWeekScored")
    assert.strictEqual(publisher, "habits")
    assert.isTrue(Schema.is(WeekScore)(0.5))
    assert.isFalse(Schema.is(WeekScore)(1.5))
    assert.deepStrictEqual([isPerfect(1), isPerfect(0.99)], [true, false])
  })
})
