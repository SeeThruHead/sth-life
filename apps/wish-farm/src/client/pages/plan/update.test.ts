import { describe, expect, it } from "vitest"
import { Option } from "effect"
import { Day } from "@sth-life/kernel/Day.ts"
import { Message, initial, shownMonth, update } from "./update.ts"

const day = Day.make

describe("plan page state", () => {
  it("opens on the detailed timeline, in this month", () => {
    expect(initial.view).toBe("timeline")
    expect(shownMonth(initial, day("2026-10-23"))).toBe("2026-10-01")
  })

  it("switches views, steps months either way, and selecting a day shows its month", () => {
    const calendar = update(initial, Message.ChoseView({ view: "calendar" })).model
    const next = update(calendar, Message.MovedMonth({ from: day("2026-10-23"), by: 1 })).model
    const back = update(next, Message.MovedMonth({ from: shownMonth(next, day("2026-10-23")), by: -2 })).model
    const picked = update(back, Message.SelectedDay({ day: day("2027-03-15") })).model

    expect(calendar.view).toBe("calendar")
    expect(shownMonth(next, day("2026-10-23"))).toBe("2026-11-01")
    expect(shownMonth(back, day("2026-10-23"))).toBe("2026-09-01")
    expect(picked.selected).toEqual(Option.some("2027-03-15"))
    expect(shownMonth(picked, day("2026-10-23"))).toBe("2027-03-01")
    expect(update(picked, Message.MovedMonth({ from: day("2027-03-01"), by: 1 })).model.selected).toEqual(Option.none())
  })
})
