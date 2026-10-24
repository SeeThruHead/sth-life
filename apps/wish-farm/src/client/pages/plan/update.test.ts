import { describe, expect, it } from "vitest"
import { Option } from "effect"
import { Day } from "@sth-life/kernel/Day.ts"
import { Message, initial, shownView, update } from "./update.ts"

const day = Day.make
const names = (result: ReturnType<typeof update>) => (result.commands ?? []).map((command) => command.name)

describe("plan page state", () => {
  it("opens on the detailed timeline with each side scrolling on its own", () => {
    expect(initial).toEqual({ view: "timeline", selected: Option.none(), locked: false, leading: Option.none() })
  })

  it("large screens have no overview, the timeline beside it covers it", () => {
    expect([shownView("overview", true), shownView("overview", false), shownView("calendar", true)]).toEqual([
      "timeline",
      "overview",
      "calendar"
    ])
  })

  it("switches views, and picking a day shows it and brings it into view in the timeline", () => {
    const calendar = update(initial, Message.ChoseView({ view: "calendar" }))
    const picked = update(calendar.model, Message.SelectedDay({ day: day("2027-03-15") }))
    const closed = update(picked.model, Message.ClosedDay())

    expect(calendar.model.view).toBe("calendar")
    expect(picked.model.selected).toEqual(Option.some("2027-03-15"))
    expect(names(picked)).toEqual(["RevealDay"])
    expect(closed.model.selected).toEqual(Option.none())
  })

  it("when scrolling is locked, only the side being scrolled by hand moves the other", () => {
    const leading = update(initial, Message.Led({ pane: "first" })).model
    const locked = update(leading, Message.ToggledLock()).model

    expect(update(leading, Message.Led({ pane: "first" })).model).toBe(leading)
    expect(names(update(leading, Message.Scrolled({ pane: "first" })))).toEqual([])
    expect(names(update(locked, Message.Scrolled({ pane: "first" })))).toEqual(["FollowScroll"])
    expect(names(update(locked, Message.Scrolled({ pane: "second" })))).toEqual([])
    expect(update(locked, Message.ToggledLock()).model.locked).toBe(false)
    expect(names(update(locked, Message.ToggledLock()))).toEqual([])
    expect(update(leading, Message.ToggledLock()).commands?.map((command) => command.args)).toEqual([{ from: "first" }])
    const fromSecond = update(update(initial, Message.Led({ pane: "second" })).model, Message.ToggledLock())
    expect(fromSecond.commands?.map((command) => command.args)).toEqual([{ from: "second" }])
    expect(update(initial, Message.ToggledLock()).commands?.map((command) => command.args)).toEqual([{ from: "first" }])
    expect(update(locked, Message.Aligned()).model).toBe(locked)
  })
})
