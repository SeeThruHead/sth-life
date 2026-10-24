import { describe, expect, it } from "vitest"
import { Day } from "@sth-life/kernel/Day.ts"
import { dollars } from "../../../kernel/Money.ts"
import * as Sample from "../../sample/sample.ts"
import { calendarMonths, daysOf, monthGrid, monthName, months, totalsOf } from "./days.ts"
import { feedOf } from "./feed.ts"

const day = Day.make
const feed = feedOf(Sample.plan, Sample.forecastFor())
const shown = daysOf(feed)

describe("the calendar shows the timeline", () => {
  it("each day carries the same items and amounts as the timeline, one per wish", () => {
    expect(shown.find((entry) => entry.day === "2026-10-30")?.events).toEqual([
      { kind: "pay", label: "Pay", amount: dollars(7312.73) },
      { kind: "save", label: "Savings 2026", amount: dollars(2108.69) },
      { kind: "save", label: "Tablet", amount: dollars(463.04) }
    ])
    expect(shown.map((entry) => entry.day)).toEqual([...new Set(feed.map((entry) => entry.day))])
  })

  it("a filled wish, a lump sum, an ending and a missed deadline each have their kind", () => {
    const all = shown.flatMap((entry) => entry.events)

    expect(all).toContainEqual({ kind: "funded", label: "Tablet", amount: dollars(1236.96) })
    expect(all).toContainEqual({ kind: "windfall", label: "Tax refund", amount: dollars(8432) })
    expect(all).toContainEqual({ kind: "stops", label: "Car", amount: null })
    expect(daysOf([{ _tag: "Missed", day: day("2026-12-31"), label: "Boat" }])).toEqual([
      { day: day("2026-12-31"), events: [{ kind: "missed", label: "Boat", amount: null }] }
    ])
    expect(daysOf([{ _tag: "Saved", day: day("2026-10-23"), shares: [] }])).toEqual([
      { day: day("2026-10-23"), events: [] }
    ])
  })
})

describe("the calendar", () => {
  it("lists the months the plan covers", () => {
    expect(months(day("2026-10-23"), day("2027-01-05"))).toEqual([
      "2026-10-01",
      "2026-11-01",
      "2026-12-01",
      "2027-01-01"
    ])
  })

  it("a month is whole weeks from Sunday to Saturday, with the days outside the month marked", () => {
    const grid = monthGrid(day("2026-10-01"), shown)
    const cells = grid.flat()

    expect(grid.every((week) => week.length === 7)).toBe(true)
    expect(cells[0]).toMatchObject({ day: "2026-09-27", inMonth: false })
    expect(cells.find((cell) => cell.day === "2026-10-30")).toMatchObject({ inMonth: true })
    expect(cells.find((cell) => cell.day === "2026-10-30")?.events.length).toBeGreaterThan(2)
    expect(cells.at(-1)).toMatchObject({ day: "2026-10-31", inMonth: true })
    expect(cells.find((cell) => cell.day === "2026-10-05")?.events).toEqual([])
  })
})

describe("months", () => {
  it("names months for people", () => {
    expect(monthName(day("2026-10-01"))).toBe("October 2026")
    expect(monthName(day("2027-01-01"))).toBe("January 2027")
  })
})

describe("month totals and the months to scroll through", () => {
  it("adds up what came in, the expenses and what was put toward wishes, as the timeline shows them", () => {
    expect(totalsOf(feed.filter((entry) => entry.day.startsWith("2026-11")))).toEqual({
      in: dollars(14625.46),
      out: dollars(5528),
      saved: dollars(9097.46)
    })
    expect(totalsOf([])).toEqual({ in: 0, out: 0, saved: 0 })
  })

  it("runs from this month to the month of the last planned day", () => {
    const all = calendarMonths(day("2026-10-23"), shown)

    expect(all[0]).toBe("2026-10-01")
    expect(all.at(-1)).toBe(`${shown.at(-1)?.day.slice(0, 7)}-01`)
    expect(calendarMonths(day("2026-10-23"), [])).toEqual(["2026-10-01"])
  })
})
