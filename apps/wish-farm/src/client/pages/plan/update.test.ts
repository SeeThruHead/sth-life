import { describe, expect, it } from "vitest"
import { Option } from "effect"
import { Day } from "@sth-life/kernel/Day.ts"
import { Message, OutMessage, initial, shownView, update } from "./update.ts"
import { WishId } from "../../../kernel/Ids.ts"

const day = Day.make
const names = (result: ReturnType<typeof update>) => (result.commands ?? []).map((command) => command.name)

describe("plan page state", () => {
  it("opens on the detailed timeline with each side scrolling on its own", () => {
    expect(initial).toEqual({ view: "timeline", selected: Option.none(), together: false })
  })

  it("there are two views, the timeline and the calendar; the old overview opens the timeline", () => {
    expect([shownView("overview"), shownView("timeline"), shownView("calendar")]).toEqual([
      "timeline",
      "timeline",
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
    expect(update(picked.model, Message.Revealed()).model).toBe(picked.model)
  })

  it("the lock turns both sides into one scroll and back", () => {
    const together = update(initial, Message.ToggledTogether()).model

    expect(together.together).toBe(true)
    expect(update(together, Message.ToggledTogether()).model.together).toBe(false)
  })

  it("picking a wish for a tagged purchase hands the pick to the app; the empty choice does nothing", () => {
    const wishId = "01900000-0000-7000-8000-a00000000001"

    expect(update(initial, Message.PickedWish({ lineId: "t-9", wishId })).outMessage).toEqual(
      OutMessage.PickPurchase({ lineId: "t-9", wishId: WishId.make(wishId) })
    )
    expect(update(initial, Message.PickedWish({ lineId: "t-9", wishId: "" }))).toEqual({ model: initial })
  })
})
