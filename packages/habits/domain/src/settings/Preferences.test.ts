import { assert, describe, it } from "@effect/vitest"
import { Schema } from "effect"
import { DayCutoffHour, TimeZoneName } from "@sth-life/kernel/Day.ts"
import {
  MinuteOfDay,
  Percent,
  StoredSettings,
  applyPatch,
  changesReminders,
  combine,
  defaultPreferences,
  defaultSettings,
  newUserPreferences,
  split
} from "./Preferences.ts"

describe("habits preferences", () => {
  it("settings saved before a field existed decode with that field's default", () => {
    assert.deepStrictEqual(Schema.decodeSync(StoredSettings)({}), defaultSettings)
    assert.deepStrictEqual(Schema.decodeUnknownSync(StoredSettings)({ away: true, appearance: "ignored" }), {
      ...defaultSettings,
      away: true
    })
  })

  it("a new person's day ends at 2 a.m., and everything else starts at the defaults", () => {
    assert.strictEqual(newUserPreferences.dayCutoffHour, 2)
    assert.deepStrictEqual(defaultPreferences, { ...newUserPreferences, ...defaultSettings })
  })

  it("a change splits into what the framework keeps and what habits keeps, and they recombine", () => {
    const reminders = [{ slot: "morning" as const, on: false, minute: MinuteOfDay.make(420) }]

    const patch = {
      timeZone: TimeZoneName.make("Asia/Tokyo"),
      dayCutoffHour: DayCutoffHour.make(4),
      away: true,
      awayShare: Percent.make(50),
      reminders
    }

    const parts = split(patch)

    assert.deepStrictEqual(parts.core, { timeZone: patch.timeZone, dayCutoffHour: patch.dayCutoffHour })
    assert.deepStrictEqual(parts.settings, { away: true, awayShare: patch.awayShare, reminders })
    assert.deepStrictEqual(split({}), { core: {}, settings: {} })
    assert.deepStrictEqual(combine(newUserPreferences, defaultSettings), defaultPreferences)
    assert.deepStrictEqual(applyPatch(defaultPreferences, patch), { ...defaultPreferences, ...patch })
  })

  it("reminders are rescheduled only when a reminder, the time zone or the day's end changes", () => {
    assert.isTrue(changesReminders({ reminders: [] }))
    assert.isTrue(changesReminders({ timeZone: TimeZoneName.make("Asia/Tokyo") }))
    assert.isTrue(changesReminders({ dayCutoffHour: DayCutoffHour.make(3) }))
    assert.isFalse(changesReminders({ away: true }))
    assert.isFalse(changesReminders({}))
  })
})
