import { describe, expect, it } from "vitest"
import * as Form from "@sth-life/framework/Form.ts"
import * as Sample from "../../sample/budget.ts"
import { dollars } from "../../../kernel/Money.ts"
import { CategoryName } from "../../../domains/configuration/Category.ts"
import { tableFrom } from "./props.ts"
import { Message, OutMessage, initial, update } from "./update.ts"
import type { Model, Return } from "./update.ts"

const data = { groups: Sample.groups, month: Sample.february }

const rent = Sample.categoryId(1)
const electricity = Sample.categoryId(2)
const insurance = Sample.categoryId(4)
const groceries = Sample.categoryId(5)
const coffee = Sample.categoryId(7)
const bills = Sample.groupId(1)
const flexible = Sample.groupId(2)

const run = (messages: ReadonlyArray<Message>, model: Model = initial): Return =>
  messages.reduce<Return>((state, message) => update(state.model, message, data), { model })

const lineOf = (model: Model, index: number) => {
  const line = tableFrom(data, model).groups.flatMap((group) => group.categories)[index]
  if (line === undefined) throw new Error("no such line")

  return line
}

describe("budget page", () => {
  it("a click selects one row, a shift click selects the range from the first one, and checkboxes add or remove", () => {
    const one = run([Message.ClickedRow({ categoryId: insurance })]).model
    expect(one.selected).toEqual([insurance])
    const ranged = run([Message.HeldShift({ held: true }), Message.ClickedRow({ categoryId: electricity })], one).model
    expect(ranged.selected).toEqual([insurance, electricity, Sample.categoryId(3)])
    const released = run([Message.HeldShift({ held: false }), Message.ClickedRow({ categoryId: rent })], ranged).model
    expect(released.selected).toEqual([rent])
    expect(run([Message.HeldShift({ held: true }), Message.ClickedRow({ categoryId: rent })]).model.selected).toEqual([
      rent
    ])

    const checked = run([Message.CheckedRow({ categoryId: rent }), Message.CheckedRow({ categoryId: coffee })]).model
    expect(checked.selected).toEqual([rent, coffee])
    expect(run([Message.CheckedRow({ categoryId: rent })], checked).model.selected).toEqual([coffee])
    expect(run([Message.ClosedInspector()], checked).model.selected).toEqual([])
  })

  it("a group checkbox selects the group, or clears it once it's all selected; the header does the same for everything", () => {
    const group = run([
      Message.CheckedRow({ categoryId: groceries }),
      Message.CheckedGroup({ groupId: flexible })
    ]).model
    expect(group.selected).toHaveLength(4)
    expect(tableFrom(data, group).checked).toBe("some")
    expect(tableFrom(data, group).groups.map((line) => line.checked)).toEqual(["none", "all", "none", "none"])
    expect(run([Message.CheckedGroup({ groupId: flexible })], group).model.selected).toEqual([])

    const all = run([Message.CheckedAll()]).model
    expect(tableFrom(data, all).checked).toBe("all")
    expect(run([Message.CheckedAll()], all).model.selected).toEqual([])
    expect(tableFrom(data, initial).checked).toBe("none")
  })

  it("groups collapse one at a time or all at once, and expand all again", () => {
    const one = run([Message.ToggledGroup({ groupId: bills })]).model
    expect(one.collapsed).toEqual([bills])
    expect(run([Message.ToggledGroup({ groupId: bills })], one).model.collapsed).toEqual([])
    const all = run([Message.ToggledAllGroups()], one).model
    expect(tableFrom(data, all).allCollapsed).toBe(true)
    expect(run([Message.ToggledAllGroups()], all).model.collapsed).toEqual([])
    expect(tableFrom({ ...data, groups: [] }, initial).allCollapsed).toBe(false)
  })

  it("typing in the assigned cell keeps only what can be an amount, and saving sends the new amount", () => {
    const typed = run([Message.StartedAssigning({ categoryId: groceries }), Message.Typed({ text: "+1o0" })])
    expect(typed.model.opened).toEqual({ _tag: "Assigning", categoryId: groceries, text: "+10" })
    expect(lineOf(typed.model, 4).opened).toEqual({ _tag: "Assigning", text: "+10", placeholder: "500.00" })

    const saved = run([Message.Saved()], typed.model)
    expect(saved.model.opened).toEqual({ _tag: "Closed" })
    expect(saved.outMessage).toEqual(OutMessage.Assign({ categoryId: groceries, amount: dollars(510) }))
    expect(run([Message.Saved()], saved.model).outMessage).toBeUndefined()
  })

  it("an unchanged amount or nonsense closes the cell without sending anything, and escape cancels", () => {
    const same = run([
      Message.StartedAssigning({ categoryId: groceries }),
      Message.Typed({ text: "500" }),
      Message.Saved()
    ])
    expect(same.outMessage).toBeUndefined()
    const nonsense = run([
      Message.StartedAssigning({ categoryId: groceries }),
      Message.Typed({ text: "/0" }),
      Message.Saved()
    ])
    expect(nonsense.outMessage).toBeUndefined()
    expect(nonsense.model.opened._tag).toBe("Closed")
    const cancelled = run([Message.StartedAssigning({ categoryId: groceries }), Message.Cancelled()])
    expect(cancelled.model.opened._tag).toBe("Closed")
  })

  it("renaming starts from the name, refuses a blank one, and sends a good one", () => {
    const started = run([Message.StartedRenaming({ categoryId: coffee })]).model
    expect(started.opened).toEqual({ _tag: "Renaming", categoryId: coffee, name: Form.filled("☕ Coffee") })
    const blank = run([Message.Typed({ text: " " }), Message.Saved()], started)
    expect(blank.outMessage).toBeUndefined()
    expect(lineOf(blank.model, 6).opened).toEqual({ _tag: "Renaming", text: " ", errors: ["Enter a name"] })
    const named = run([Message.Typed({ text: " Café " }), Message.Saved()], blank.model)
    expect(named.outMessage).toEqual(OutMessage.Rename({ categoryId: coffee, name: CategoryName.make("Café") }))
    expect(run([Message.StartedRenaming({ categoryId: Sample.categoryId(99) })]).model.opened).toEqual({
      _tag: "Renaming",
      categoryId: Sample.categoryId(99),
      name: Form.filled("")
    })
  })

  it("adding a category to a group sends its name", () => {
    const added = run([
      Message.StartedAdding({ groupId: flexible }),
      Message.Typed({ text: "🍕 Pizza" }),
      Message.Saved()
    ])
    expect(added.outMessage).toEqual(OutMessage.AddCategory({ groupId: flexible, name: CategoryName.make("🍕 Pizza") }))
    const open = run([Message.StartedAdding({ groupId: flexible })]).model
    expect(tableFrom(data, open).groups[1]?.adding._tag).toBe("Some")
    expect(tableFrom(data, open).groups[0]?.adding._tag).toBe("None")
  })

  it("activity and move money open on one category and close on a second press; typing elsewhere changes nothing", () => {
    const activity = run([Message.ShowedActivity({ categoryId: groceries })]).model
    expect(activity.opened).toEqual({ _tag: "Activity", categoryId: groceries })
    expect(run([Message.ShowedActivity({ categoryId: groceries })], activity).model.opened._tag).toBe("Closed")
    expect(run([Message.ShowedActivity({ categoryId: coffee })], activity).model.opened).toEqual({
      _tag: "Activity",
      categoryId: coffee
    })
    expect(run([Message.Typed({ text: "x" }), Message.Saved()], activity).model).toEqual(activity)
    expect(lineOf(activity, 4).opened).toMatchObject({ _tag: "Activity", total: "-$320.00" })
    expect(lineOf(activity, 0).opened).toEqual({ _tag: "Closed" })

    const moving = run([Message.ShowedMoveMoney({ categoryId: Sample.categoryId(1) })]).model
    expect(lineOf(moving, 0).opened).toEqual({ _tag: "Moving", text: "No money to move" })
    expect(lineOf(run([Message.ShowedMoveMoney({ categoryId: electricity })]).model, 1).opened).toEqual({
      _tag: "Moving",
      text: "Cover $15.00 from another category"
    })
    expect(lineOf(run([Message.ShowedMoveMoney({ categoryId: groceries })]).model, 4).opened).toEqual({
      _tag: "Moving",
      text: "Move $180.00 to another category"
    })
    const unnamed = {
      ...data,
      month: { ...data.month, spending: [{ categoryId: coffee, payee: "", amount: dollars(-3) }] }
    }
    const coffeeLine = tableFrom(unnamed, run([Message.ShowedActivity({ categoryId: coffee })]).model).groups[1]
      ?.categories[2]
    expect(coffeeLine?.opened).toEqual({
      _tag: "Activity",
      total: "-$38.00",
      lines: [{ payee: "—", amount: "-$3.00", inflow: false }]
    })
    expect(run([Message.Stayed(), Message.Focused()], moving).model).toEqual(moving)
  })

  it("each row shows its status, badge and amounts the way the budget reads", () => {
    const lines = tableFrom(data, initial).groups.flatMap((group) => group.categories)
    expect(lines.map((line) => line.status.tone)).toContain("warning")
    expect(lines[1]).toMatchObject({
      name: "⚡ Electricity",
      target: "Target: $80.00",
      status: { text: "Overspent $95.00 of $80.00", tone: "danger" },
      available: { state: "overspent", amount: "-$15.00" },
      assigned: { text: "$80.00", muted: false }
    })
    expect(lines[6]).toMatchObject({ target: null, status: { text: "", tone: "quiet" } })
    expect(lines[8]?.available.state).toBe("underfunded")
    expect(lines.find((line) => line.name === "🛒 Groceries")?.available.state).toBe("funded")
  })
})
