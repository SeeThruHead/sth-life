import { describe, expect, it } from "vitest"
import * as Form from "@sth-life/framework/Form.ts"
import * as Sample from "../../sample/budget.ts"
import { MovedAmount } from "../../../domains/transactions/Assigning.ts"
import { dollars } from "../../../kernel/Money.ts"
import { Month } from "../../../kernel/Month.ts"
import { CategoryName } from "../../../domains/configuration/Category.ts"
import { Option } from "effect"
import {
  coverFrom,
  editorChoices,
  escapeClears,
  headerFrom,
  inspectorFrom,
  overspentOf,
  addingGroup,
  tableFrom
} from "./props.ts"
import { TargetMessage, draftOf, submitted, typedAmount } from "./target.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { GroupName, snoozedFor } from "../../../domains/configuration/Category.ts"
import { Message, OutMessage, initial, update } from "./update.ts"
import { assignSheetFrom } from "./props.ts"
import type { Model, Return } from "./update.ts"

const data = { groups: Sample.groups, month: Sample.february, ahead: [] }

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
    expect(saved.model).toMatchObject({ opened: typed.model.opened, saving: "opened" })
    expect(saved.outMessage).toEqual(OutMessage.Assign({ categoryId: groceries, amount: dollars(510) }))
    expect(run([Message.Saved()], saved.model).outMessage).toBeUndefined()
    expect(run([Message.SaveLanded()], saved.model).model).toMatchObject({ opened: { _tag: "Closed" }, saving: null })
    expect(run([Message.SaveFailed()], saved.model).model).toMatchObject({ opened: typed.model.opened, saving: null })
    expect(run([Message.SaveLanded()], typed.model).model).toEqual(typed.model)
    expect(run([Message.Cancelled(), Message.SaveLanded()], saved.model).model.saving).toBeNull()
  })

  it("on a phone the keypad types the amount, the need fills the target, and details opens the category", () => {
    const gifts = Sample.categoryId(13)
    const opened = run([Message.StartedAssigning({ categoryId: gifts })]).model
    expect(assignSheetFrom(data, opened)).toEqual(
      Option.some({
        categoryId: gifts,
        name: "🎄 Gifts",
        available: "-$40.00",
        amount: "$0.00",
        typing: false,
        need: Option.some("Assign $400.00 more to reach the target"),
        snooze: Option.some(false)
      })
    )
    const typed = run([Message.PressedKey({ key: "-" }), Message.PressedKey({ key: "5" })], opened).model
    expect(assignSheetFrom(data, typed)).toMatchObject(Option.some({ amount: "− $5", typing: true }))
    expect(assignSheetFrom(data, run([Message.PressedKey({ key: "5" })], opened).model)).toMatchObject(
      Option.some({ amount: "$5" })
    )
    expect(
      assignSheetFrom(data, run([Message.PressedKey({ key: "+" }), Message.PressedKey({ key: "9" })], opened).model)
    ).toMatchObject(Option.some({ amount: "+ $9" }))
    expect(run([Message.PressedNeed()], opened).outMessage).toEqual(
      OutMessage.Assign({ categoryId: gifts, amount: dollars(400) })
    )
    expect(run([Message.PressedSnooze()], opened).outMessage).toEqual(
      OutMessage.SnoozeTarget({ categoryId: gifts, month: data.month.month })
    )
    expect(run([Message.OpenedDetails()], opened).model).toMatchObject({
      opened: { _tag: "Closed" },
      selected: [gifts]
    })

    const funded = run([Message.StartedAssigning({ categoryId: Sample.categoryId(1) })]).model
    expect(assignSheetFrom(data, funded)).toMatchObject(Option.some({ need: Option.none() }))
    expect(run([Message.PressedNeed()], funded).outMessage).toBeUndefined()
    const quiet = run([Message.StartedAssigning({ categoryId: coffee })]).model
    expect(assignSheetFrom(data, quiet)).toMatchObject(Option.some({ snooze: Option.none() }))
    expect(assignSheetFrom(data, run([Message.StartedAssigning({ categoryId: Sample.categoryId(99) })]).model)).toEqual(
      Option.none()
    )
    expect(
      run([Message.PressedNeed()], run([Message.StartedAssigning({ categoryId: Sample.categoryId(99) })]).model)
        .outMessage
    ).toBeUndefined()
    expect(assignSheetFrom(data, initial)).toEqual(Option.none())
    expect(run([Message.PressedKey({ key: "1" }), Message.PressedNeed(), Message.OpenedDetails()]).model).toEqual(
      initial
    )
  })

  it("an unchanged amount, an untouched or cleared cell, or nonsense closes the cell without sending anything, and escape cancels", () => {
    const untouched = run([Message.StartedAssigning({ categoryId: groceries }), Message.Saved()])
    expect(untouched.outMessage).toBeUndefined()

    const cleared = run([
      Message.StartedAssigning({ categoryId: groceries }),
      Message.Typed({ text: " " }),
      Message.Saved()
    ])

    expect(cleared.outMessage).toBeUndefined()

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

  it("hiding from the rename popover closes it, unselects the category and sends it hidden; the hidden list opens and shows one again", () => {
    const hidden = run([
      Message.ClickedRow({ categoryId: coffee }),
      Message.StartedRenaming({ categoryId: coffee }),
      Message.PressedHide({ categoryId: coffee })
    ])

    expect(hidden.outMessage).toEqual(OutMessage.SetHidden({ categoryId: coffee, hidden: true }))
    expect([hidden.model.opened._tag, hidden.model.selected]).toEqual(["Closed", []])
    const toggled = run([Message.ToggledHidden()], hidden.model)
    expect(toggled.model.showingHidden).toBe(true)
    expect(run([Message.ToggledHidden()], toggled.model).model.showingHidden).toBe(false)
    expect(run([Message.PressedShow({ categoryId: coffee })], toggled.model).outMessage).toEqual(
      OutMessage.SetHidden({ categoryId: coffee, hidden: false })
    )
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
    expect(lineOf(moving, 0).opened).toMatchObject({ _tag: "Moving", text: "No money to move", amount: "0.00" })
    expect(run([Message.ShowedMoveMoney({ categoryId: electricity })]).model.opened).toEqual({
      _tag: "Covering",
      scope: electricity,
      at: null,
      from: "",
      picking: false,
      query: ""
    })
    expect(lineOf(run([Message.ShowedMoveMoney({ categoryId: groceries })]).model, 4).opened).toMatchObject({
      _tag: "Moving",
      title: "Move Money",
      text: "Move $180.00 to another category",
      direction: "To"
    })
    expect(run([Message.ShowedMoveMoney({ categoryId: Sample.categoryId(1) })], moving).model.opened._tag).toBe(
      "Closed"
    )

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
    expect(run([Message.Stayed(), Message.Focused(), Message.Placed()], moving).model).toEqual(moving)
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

  it("the header steps months, opens the breakdown and the assign menu, and its actions apply to every category", () => {
    expect(run([Message.SteppedMonth({ step: 1 })]).outMessage).toEqual(OutMessage.StepMonth({ step: 1 }))
    const breakdown = run([Message.ToggledBreakdown()]).model
    expect(headerFrom(data, breakdown).breakdown).toEqual(
      Option.some({
        added: "$5,250.00",
        leftover: "+$1,250.00",
        inflows: "+$4,000.00",
        inflowsLabel: "Inflow: Ready to Assign transactions in February 2026",
        taken: "$3,427.00",
        assigned: "-$3,427.00",
        assignedLabel: "Assigned in February 2026",
        total: "+$1,823.00",
        positive: true
      })
    )
    expect(run([Message.ToggledBreakdown()], breakdown).model.opened._tag).toBe("Closed")
    const menu = run([Message.ToggledAssignMenu(), Message.ChoseAssignTab({ tab: "manually" })]).model
    expect(headerFrom(data, menu)).toMatchObject({
      month: "February 2026",
      ready: "$1,823.00",
      negative: false,
      assign: Option.some({ tab: "manually", assignedLastMonth: "$3,407.00", spentLastMonth: "$2,919.20" })
    })
    const pressed = run([Message.PressedAutoAssign({ kind: "underfunded", scope: "all" })], menu)
    expect(pressed.model.opened._tag).toBe("Closed")
    expect(pressed.outMessage).toMatchObject({ _tag: "AutoAssign", kind: "underfunded" })
    expect(pressed.outMessage?._tag === "AutoAssign" ? pressed.outMessage.categoryIds : []).toHaveLength(13)
    const negative = { ...data, month: { ...data.month, inflows: dollars(0) } }
    expect(headerFrom(negative, run([Message.ToggledBreakdown()]).model)).toMatchObject({
      negative: true,
      breakdown: Option.some({ total: "-$2,177.00", positive: false })
    })
    expect(run([Message.PressedUndo()]).outMessage).toEqual(OutMessage.Undo())
    expect(run([Message.PressedRedo()]).outMessage).toEqual(OutMessage.Redo())
  })

  it("quick filters and the search narrow the table; an empty result says why", () => {
    const names = (model: Model) =>
      tableFrom(data, model).groups.flatMap((group) => group.categories.map((line) => line.name))

    expect(overspentOf(data)).toBe(3)
    expect(names(run([Message.ChoseFilter({ filter: "overspent" })]).model)).toEqual([
      "⚡ Electricity",
      "🍽️ Dining Out",
      "🎄 Gifts"
    ])
    expect(names(run([Message.ChoseFilter({ filter: "available" })]).model)).toContain("☕ Coffee")
    const searched = run([Message.Searched({ text: " GRO " })]).model
    expect(names(searched)).toEqual(["🛒 Groceries"])
    expect(tableFrom(data, searched).groups).toHaveLength(4)
    const nothing = run([Message.Searched({ text: "zzz" }), Message.ChoseFilter({ filter: "underfunded" })]).model
    expect(tableFrom(data, nothing)).toMatchObject({ groups: [], empty: "No categories match the current filter." })
    expect(tableFrom(data, initial).empty).toBe("No categories yet. Add a category group to get started.")
  })

  it("adding a group needs a name, then sends it", () => {
    const open = run([Message.StartedAddingGroup()]).model
    expect(addingGroup(open)).toEqual(Option.some({ text: "", errors: [], saving: false }))
    expect(addingGroup(initial)).toEqual(Option.none())
    const blank = run([Message.Saved()], open)
    expect(addingGroup(blank.model)).toEqual(Option.some({ text: "", errors: ["Enter a name"], saving: false }))
    const named = run([Message.Typed({ text: "🐶 Pets" }), Message.Saved()], blank.model)
    expect(named.outMessage).toEqual(OutMessage.AddGroup({ name: GroupName.make("🐶 Pets") }))
    expect(addingGroup(named.model)).toEqual(Option.some({ text: "🐶 Pets", errors: [], saving: true }))
  })

  it("with nothing selected the inspector sums the month and offers what would change something", () => {
    const shown = inspectorFrom(data, initial)
    expect(shown).toMatchObject({
      _tag: "Summary",
      totals: {
        labels: ["Total Budgeted", "Total Activity", "Total Available"],
        assigned: "$3,427.00",
        activity: "-$2,813.00",
        activityNegative: true,
        available: { state: "funded" }
      },
      autoOpen: true,
      underfunded: true,
      lastMonth: true,
      spentLastMonth: true,
      anyAssigned: true,
      anyAvailable: true
    })
    const empty = { groups: [], month: Sample.emptyMonth, ahead: [] }
    expect(inspectorFrom(empty, initial)).toMatchObject({
      totals: { available: { state: "zero" }, activityNegative: false },
      underfunded: false,
      anyAssigned: false
    })
    const owing = { ...data, month: { ...data.month, categories: data.month.categories.slice(1, 2) } }
    expect(inspectorFrom(owing, initial)).toMatchObject({ totals: { available: { state: "overspent" } } })
    expect(inspectorFrom(data, run([Message.ToggledSection({ section: "auto" })]).model)).toMatchObject({
      autoOpen: false
    })
  })

  it("one selected category shows its target, and a target can be created, checked, saved, edited or deleted", () => {
    const gifts = Sample.categoryId(13)
    const chosen = run([Message.CheckedRow({ categoryId: gifts })]).model
    expect(inspectorFrom(data, chosen)).toMatchObject({
      _tag: "Selection",
      title: "🎄 Gifts",
      subtitle: "📅 Annual Bills",
      underfunded: "$400.00",
      assignedLastMonth: "",
      spentLastMonth: "",
      anyAssigned: false,
      anyAvailable: true,
      single: Option.some({
        targetOpen: true,
        hasTarget: true,
        notesOpen: false,
        note: "",
        target: {
          _tag: "Shown",
          label: "Yearly Target",
          amount: "$400.00",
          progress: 0,
          tone: "bad",
          funded: "$0.00 of $400.00",
          stillNeeded: Option.some("$400.00")
        }
      })
    })
    const editing = run([Message.StartedTarget()], chosen).model
    expect(inspectorFrom(data, editing)).toMatchObject({ single: Option.some({ target: { _tag: "Editing" } }) })

    const wrong = run(
      [Message.GotTarget({ message: TargetMessage.TypedAmount({ text: "x" }) }), Message.SavedTarget()],
      editing
    )

    expect(wrong.outMessage).toBeUndefined()

    const saved = run(
      [Message.GotTarget({ message: TargetMessage.TypedAmount({ text: "450" }) }), Message.SavedTarget()],
      wrong.model
    )

    expect(saved.outMessage).toEqual(
      OutMessage.SaveTarget({
        categoryId: gifts,
        target: { _tag: "Yearly", amount: dollars(450), date: Day.make("2026-12-01"), next: "set_aside" }
      })
    )
    expect(inspectorFrom(data, saved.model)).toMatchObject({
      single: Option.some({ target: { _tag: "Editing", saving: true } })
    })
    expect(run([Message.SavedTarget()], saved.model).outMessage).toBeUndefined()
    expect(run([Message.SaveLanded()], saved.model).model.inspector.editing).toEqual(Option.none())
    expect(run([Message.StartedTarget(), Message.SaveLanded()], saved.model).model.inspector.editing).toMatchObject(
      Option.some({})
    )
    expect(run([Message.StartedTarget(), Message.CancelledTarget()], chosen).model).toEqual(chosen)
    expect(run([Message.DeletedTarget()], chosen).outMessage).toEqual(
      OutMessage.SaveTarget({ categoryId: gifts, target: null })
    )
    expect(run([Message.SavedTarget(), Message.DeletedTarget()]).outMessage).toBeUndefined()
    const month = data.month.month
    expect(run([Message.PressedSnooze()], chosen).outMessage).toEqual(
      OutMessage.SnoozeTarget({ categoryId: gifts, month })
    )
    const sleeping = { ...data, groups: snoozedFor(data.groups, gifts, month) }
    expect(update(chosen, Message.PressedSnooze(), sleeping).outMessage).toEqual(
      OutMessage.SnoozeTarget({ categoryId: gifts, month: null })
    )
    expect(inspectorFrom(sleeping, chosen)).toMatchObject({
      single: Option.some({ target: { stillNeeded: Option.none(), snooze: { snoozed: true } } })
    })
    expect(inspectorFrom(data, chosen)).toMatchObject({
      single: Option.some({ target: { snooze: { snoozed: false } } })
    })
    expect(run([Message.PressedSnooze()]).outMessage).toBeUndefined()
    expect(run([Message.GotTarget({ message: TargetMessage.LeftAmount() })]).model).toEqual(initial)

    const coffeeOnly = run([Message.CheckedRow({ categoryId: Sample.categoryId(7) })]).model
    expect(inspectorFrom(data, coffeeOnly)).toMatchObject({
      single: Option.some({ hasTarget: false, target: { _tag: "None" } })
    })
    expect(inspectorFrom(data, run([Message.StartedTarget()], coffeeOnly).model)).toMatchObject({
      single: Option.some({ target: { _tag: "Editing", draft: { kind: "Monthly", existing: false } } })
    })
    const half = run([Message.CheckedRow({ categoryId: Sample.categoryId(9) })]).model
    expect(inspectorFrom(data, half)).toMatchObject({ single: Option.some({ target: { tone: "bad" } }) })
    const full = run([Message.CheckedRow({ categoryId: Sample.categoryId(1) })]).model
    expect(inspectorFrom(data, full)).toMatchObject({
      single: Option.some({ target: { tone: "good", stillNeeded: Option.none() } })
    })

    const nearly = {
      ...data,
      month: {
        ...data.month,
        categories: data.month.categories.map((entry) =>
          entry.categoryId === Sample.categoryId(9) ? { ...entry, assigned: dollars(400) } : entry
        )
      }
    }

    expect(inspectorFrom(nearly, half)).toMatchObject({ single: Option.some({ target: { tone: "warn" } }) })

    const free = {
      ...data,
      groups: data.groups.map((group) => ({
        ...group,
        categories: group.categories.map((category) =>
          category.id === Sample.categoryId(1)
            ? { ...category, target: { _tag: "Custom" as const, amount: dollars(0), behavior: "balance" as const } }
            : category
        )
      }))
    }

    expect(inspectorFrom(free, full)).toMatchObject({
      single: Option.some({ target: { progress: 0, label: "Custom Target" } })
    })
  })

  it("a note is kept while typing and saved on leaving; changing the selection starts the inspector fresh", () => {
    const gifts = Sample.categoryId(13)

    const typing = run([
      Message.CheckedRow({ categoryId: gifts }),
      Message.ToggledSection({ section: "notes" }),
      Message.TypedNote({ text: "Mom" })
    ]).model

    expect(inspectorFrom(data, typing)).toMatchObject({ single: Option.some({ notesOpen: true, note: "Mom" }) })
    const left = run([Message.LeftNote()], typing)
    expect(left.outMessage).toEqual(OutMessage.SaveNote({ categoryId: gifts, note: "Mom" }))
    expect(run([Message.LeftNote()], left.model).outMessage).toBeUndefined()
    const moved = run([Message.CheckedRow({ categoryId: rent })], typing).model
    expect(moved.inspector).toEqual(initial.inspector)
  })

  it("several selected categories are summed, and their auto-assign rows act on just them", () => {
    const flexibleGroup = run([Message.CheckedGroup({ groupId: flexible })]).model
    expect(inspectorFrom(data, flexibleGroup)).toMatchObject({
      _tag: "Selection",
      title: "4 Categories Selected",
      subtitle: "🛒 Groceries, 🍽️ Dining Out, ☕ Coffee, ⛽ Gas",
      single: Option.none(),
      underfunded: "",
      assignedLastMonth: "$820.00",
      spentLastMonth: "$741.80"
    })
    const pressed = run([Message.PressedAutoAssign({ kind: "spentLastMonth", scope: "selected" })], flexibleGroup)
    expect(pressed.outMessage).toEqual(
      OutMessage.AutoAssign({ kind: "spentLastMonth", categoryIds: flexibleGroup.selected })
    )
    expect(run([Message.StartedTarget()], flexibleGroup).model.inspector.editing).toEqual(Option.some(draftOf(null)))
  })

  it("dragging moves a category before another, to the top of a group, or moves a whole group, and dims what's dragged", () => {
    const startedCategory = run([Message.StartedDrag({ drag: { _tag: "Category", categoryId: coffee } })]).model

    const over = run(
      [Message.DraggedOver({ drop: { _tag: "Category", categoryId: groceries, groupId: flexible } })],
      startedCategory
    ).model

    expect(
      run([Message.DraggedOver({ drop: { _tag: "Category", categoryId: groceries, groupId: flexible } })], over).model
    ).toBe(over)
    expect(lineOf(over, 6)).toMatchObject({ dragging: true, dropBefore: false })
    expect(lineOf(over, 4)).toMatchObject({ dragging: false, dropBefore: true })
    const dropped = run([Message.Dropped()], over)
    expect(dropped.outMessage).toEqual(
      OutMessage.MoveCategory({ categoryId: coffee, groupId: flexible, before: groceries })
    )
    expect(dropped.model.dragging).toEqual(Option.none())

    const toGroup = run(
      [Message.DraggedOver({ drop: { _tag: "Group", groupId: bills } }), Message.Dropped()],
      startedCategory
    )

    expect(toGroup.outMessage).toEqual(OutMessage.MoveCategory({ categoryId: coffee, groupId: bills, before: rent }))

    const emptyGroup = {
      groups: [...data.groups, { id: Sample.groupId(9), name: GroupName.make("Empty"), hidden: false, categories: [] }],
      month: data.month,
      ahead: []
    }

    expect(
      update(
        update(
          startedCategory,
          Message.DraggedOver({ drop: { _tag: "Group", groupId: Sample.groupId(9) } }),
          emptyGroup
        ).model,
        Message.Dropped(),
        emptyGroup
      ).outMessage
    ).toEqual(OutMessage.MoveCategory({ categoryId: coffee, groupId: Sample.groupId(9), before: null }))
    expect(
      run(
        [Message.DraggedOver({ drop: { _tag: "Category", categoryId: coffee, groupId: flexible } }), Message.Dropped()],
        startedCategory
      ).outMessage
    ).toBeUndefined()

    const startedGroup = run([Message.StartedDrag({ drag: { _tag: "Group", groupId: flexible } })]).model
    expect(tableFrom(data, startedGroup).groups.every((line) => line.collapsed)).toBe(true)
    expect(tableFrom(data, startedGroup).groups[1]).toMatchObject({ dragging: true })
    const groupOver = run([Message.DraggedOver({ drop: { _tag: "Group", groupId: bills } })], startedGroup).model
    expect(tableFrom(data, groupOver).groups[0]).toMatchObject({ dropBefore: true })
    expect(run([Message.Dropped()], groupOver).outMessage).toEqual(
      OutMessage.MoveGroup({ groupId: flexible, before: bills })
    )
    expect(
      run(
        [
          Message.DraggedOver({ drop: { _tag: "Category", categoryId: groceries, groupId: flexible } }),
          Message.Dropped()
        ],
        startedGroup
      ).outMessage
    ).toBeUndefined()
    expect(run([Message.EndedDrag()], groupOver).model.over).toEqual(Option.none())
    expect(run([Message.Dropped()]).outMessage).toBeUndefined()
  })
})

describe("target editor", () => {
  it("starts from the category's target or a blank monthly one, and each kind saves its own shape", () => {
    const fromYearly = draftOf({ _tag: "Yearly", amount: dollars(600), date: Day.make("2026-09-01"), next: "refill" })
    expect(fromYearly).toMatchObject({ kind: "Yearly", next: "refill", existing: true })
    expect(draftOf({ _tag: "Weekly", amount: dollars(12), weekday: 5, next: "set_aside" })).toMatchObject({
      weekday: 5
    })
    expect(draftOf({ _tag: "Monthly", amount: dollars(80), dueDay: 15, next: "set_aside" })).toMatchObject({
      dueDay: 15
    })
    expect(draftOf({ _tag: "Custom", amount: dollars(50), behavior: "balance" })).toMatchObject({ behavior: "balance" })

    const typed = { ...draftOf(null), amount: Form.filled("0") }
    expect(submitted(draftOf(null)).target).toEqual(Option.none())
    const weekly = submitted({ ...typed, kind: "Weekly", weekday: 2 })
    expect(weekly.target).toEqual(Option.some({ _tag: "Weekly", amount: dollars(0), weekday: 2, next: "set_aside" }))
    const custom = submitted({ ...typed, kind: "Custom", behavior: "refill" })
    expect(custom.target).toEqual(Option.some({ _tag: "Custom", amount: dollars(0), behavior: "refill" }))
    expect(submitted(typed).target).toEqual(
      Option.some({ _tag: "Monthly", amount: dollars(0), dueDay: 0, next: "set_aside" })
    )
    const undated = submitted({ ...draftOf(null), kind: "Yearly" })
    expect(undated.target).toEqual(Option.none())
    expect(undated.draft.date).toMatchObject({ _tag: "Invalid", errors: ["Pick a date"] })
  })

  it("the choices read with the typed amount, per week for a weekly target and per year for a yearly one", () => {
    const weekly = { ...draftOf(null), kind: "Weekly" as const, amount: { _tag: "Valid" as const, value: "12" } }
    expect(typedAmount(weekly)).toBe(dollars(12))
    expect(editorChoices(weekly).nextOptions.map((option) => option.label)).toEqual([
      "Set aside another $12.00/week",
      "Refill up to $12.00/week"
    ])
    expect(editorChoices({ ...weekly, kind: "Yearly" }).nextLabel).toBe("Next year I want to")
    expect(
      editorChoices({ ...weekly, amount: { _tag: "Valid", value: "oops" } }).behaviorOptions.map(
        (option) => option.label
      )
    ).toEqual(["Set aside $0.00", "Fill up to $0.00", "Have a balance of $0.00"])
  })

  it("Escape clears the selection only when nothing else is open", () => {
    const one = { ...initial, selected: [Sample.categoryId(1)] }
    expect(escapeClears(initial)).toBe(false)
    expect(escapeClears(one)).toBe(true)
    expect(escapeClears({ ...one, opened: { _tag: "Breakdown" } })).toBe(false)
    expect(escapeClears({ ...one, inspector: { ...one.inspector, note: Option.some("x") } })).toBe(false)
    expect(escapeClears(run([Message.StartedTarget()], one).model)).toBe(false)
  })
})

describe("moving money from the available badge", () => {
  it("moves spare money from a category, and sends nothing that can't move", () => {
    const spare = run([Message.ShowedMoveMoney({ categoryId: groceries }), Message.Saved()])
    expect(spare.outMessage).toEqual(
      OutMessage.MoveMoney({
        move: {
          from: { _tag: "Category", categoryId: groceries },
          to: { _tag: "ReadyToAssign" },
          amount: MovedAmount.make(dollars(180))
        }
      })
    )
    const nothing = run([Message.ShowedMoveMoney({ categoryId: Sample.categoryId(1) }), Message.Saved()])

    const itself = run([
      Message.ShowedMoveMoney({ categoryId: groceries }),
      Message.ChoseMoveOther({ key: groceries }),
      Message.Saved()
    ])

    expect([nothing.outMessage, itself.outMessage]).toEqual([undefined, undefined])
    expect(run([Message.ChoseMoveOther({ key: groceries })]).model).toEqual(initial)
    expect(lineOf(run([Message.ShowedMoveMoney({ categoryId: groceries })]).model, 4).opened).toMatchObject({
      choices: expect.arrayContaining([{ group: "", items: [{ value: "ReadyToAssign", label: "Ready to Assign" }] }])
    })
  })
})

const opened = (state: Return) => state.model.opened

const moves = (state: Return) =>
  state.outMessage?._tag === "Cover" ? state.outMessage.moves.map((move) => [move.from, move.to, move.amount]) : []

describe("covering overspending", () => {
  const dining = Sample.categoryId(6)
  const gifts = Sample.categoryId(13)
  it("Cover lists every overspent category in table order with the total, and takes it all from Ready to Assign", () => {
    const panel = run([Message.PressedCoverAll()])
    expect(coverFrom(data, panel.model)).toEqual(
      Option.some({
        lines: [
          { name: "⚡ Electricity", short: "-$15.00" },
          { name: "🍽️ Dining Out", short: "-$25.00" },
          { name: "🎄 Gifts", short: "-$40.00" }
        ],
        left: "$80.00",
        any: true,
        empty: "No category has money to cover with, and Ready to Assign is empty.",
        months: Option.none(),
        groups: expect.arrayContaining([
          { group: "Selected", items: [expect.objectContaining({ value: "ReadyToAssign", label: "Ready to Assign" })] }
        ]),
        chosen: "ReadyToAssign",
        shown: "Ready to Assign",
        open: false,
        query: "",
        giving: "$80.00"
      })
    )
    const picking = run([Message.OpenedCoverPicker(), Message.SearchedCover({ text: "coff" })], panel.model).model
    expect(coverFrom(data, picking)).toMatchObject(Option.some({ open: true, query: "coff" }))
    expect(
      Option.map(coverFrom(data, picking), (shown) =>
        shown.groups.flatMap((group) => group.items.map((entry) => entry.label))
      )
    ).toEqual(Option.some(["☕ Coffee"]))
    expect(coverFrom(data, run([Message.ChoseFirstCover({ orClose: true })], picking).model)).toMatchObject(
      Option.some({ shown: "☕ Coffee", open: false })
    )
    const untyped = run([Message.OpenedCoverPicker()], panel.model).model
    expect(coverFrom(data, run([Message.ChoseFirstCover({ orClose: true })], untyped).model)).toMatchObject(
      Option.some({ open: false, chosen: "ReadyToAssign" })
    )
    expect(run([Message.ChoseFirstCover({ orClose: false })], untyped).model).toEqual(untyped)
    const nothing = run([Message.SearchedCover({ text: "zzz" })], picking).model
    expect(coverFrom(data, run([Message.ChoseFirstCover({ orClose: false })], nothing).model)).toMatchObject(
      Option.some({ open: true, query: "zzz" })
    )
    expect(coverFrom(data, run([Message.ChoseFirstCover({ orClose: true })], nothing).model)).toMatchObject(
      Option.some({ open: false, query: "" })
    )
    expect(coverFrom(data, run([Message.ClosedCoverPicker()], picking).model)).toMatchObject(
      Option.some({ open: false, query: "" })
    )
    const all = run([Message.Covered()], panel.model)
    const ready = { _tag: "ReadyToAssign" }
    expect(moves(all)).toEqual([
      [ready, { _tag: "Category", categoryId: electricity }, dollars(15)],
      [ready, { _tag: "Category", categoryId: dining }, dollars(25)],
      [ready, { _tag: "Category", categoryId: gifts }, dollars(40)]
    ])
    expect(opened(all)).toMatchObject({ _tag: "Covering" })
    expect(opened(run([Message.SaveLanded()], all.model))).toEqual({ _tag: "Closed" })
  })

  it("steps through the later months that hold money and covers from the one shown, keeping its month", () => {
    const later = { ...data, ahead: Sample.ahead }
    const step = (state: Model, by: -1 | 1) => update(state, Message.SteppedCoverMonth({ step: by }), later).model
    const shown = (state: Model) => coverFrom(later, state)

    const labels = (state: Model) =>
      Option.map(shown(state), (panel) =>
        panel.groups
          .filter((group) => group.group !== "Selected")
          .flatMap((group) => group.items.map((entry) => entry.label))
      )

    const panel = update(initial, Message.PressedCoverAll(), later).model
    const march = step(panel, 1)
    const april = step(march, 1)

    expect(shown(panel)).toMatchObject(
      Option.some({
        months: Option.some({
          name: "February 2026",
          earlier: Option.none(),
          later: Option.some(Message.SteppedCoverMonth({ step: 1 }))
        })
      })
    )
    expect(shown(march)).toMatchObject(
      Option.some({
        months: Option.some({ name: "March 2026", earlier: Option.some(Message.SteppedCoverMonth({ step: -1 })) }),
        chosen: dining,
        giving: "$80.00"
      })
    )
    expect(labels(march)).toEqual(Option.some(["🍽️ Dining Out", "✈️ Vacation"]))
    expect(shown(april)).toMatchObject(
      Option.some({ months: Option.some({ name: "April 2026", later: Option.none() }), giving: "$60.00" })
    )
    expect(step(april, 1)).toEqual(april)
    expect(step(march, -1).opened).toMatchObject({ at: null })
    expect(update(initial, Message.SteppedCoverMonth({ step: 1 }), later).model).toEqual(initial)

    const fromApril = update(april, Message.Covered(), later)
    expect(fromApril.outMessage).toMatchObject({ _tag: "Cover", fromMonth: "2026-04" })
    expect(moves(fromApril)).toEqual([
      [{ _tag: "Category", categoryId: gifts }, { _tag: "Category", categoryId: electricity }, dollars(15)],
      [{ _tag: "Category", categoryId: gifts }, { _tag: "Category", categoryId: dining }, dollars(25)],
      [{ _tag: "Category", categoryId: gifts }, { _tag: "Category", categoryId: gifts }, dollars(20)]
    ])
    expect(opened(fromApril)).toMatchObject({ at: "2026-04", from: "" })
    expect(update(panel, Message.Covered(), later).outMessage).toMatchObject({ fromMonth: null })

    const spent = { ...later, ahead: Sample.ahead.filter((held) => held.month !== "2026-04") }

    const broke = {
      ...later,
      month: { ...later.month, leftover: dollars(0), inflows: dollars(0), categories: [] }
    }

    expect(coverFrom(broke, panel)).toMatchObject(
      Option.some({ any: false, empty: "Nothing in February 2026 has money to cover with. Try a later month." })
    )
    expect(coverFrom(spent, april)).toMatchObject(
      Option.some({ months: Option.some({ name: "April 2026", later: Option.none() }), any: false })
    )
    expect(update(april, Message.SteppedCoverMonth({ step: -1 }), spent).model.opened).toMatchObject({ at: "2026-03" })

    const unknown = {
      ...data,
      ahead: [{ month: Month.make("2026-03"), categoryId: Sample.categoryId(99), has: dollars(5) }]
    }

    expect(coverFrom(unknown, update(panel, Message.SteppedCoverMonth({ step: 1 }), unknown).model)).toMatchObject(
      Option.some({ any: false, empty: "Nothing is assigned in March 2026 to cover with." })
    )
  })

  it("on a phone a swipe left goes to the next month and right to the one before, and in the cover panel it steps the month to cover from", () => {
    const later = { ...data, ahead: Sample.ahead }

    const swiped = (from: Model, startX: number, endX: number) =>
      update(
        update(from, Message.StartedSwipe({ x: startX, y: 300 }), later).model,
        Message.EndedSwipe({ x: endX, y: 310 }),
        later
      )

    expect(swiped(initial, 300, 100).outMessage).toEqual(OutMessage.StepMonth({ step: 1 }))
    expect(swiped(initial, 100, 300).outMessage).toEqual(OutMessage.StepMonth({ step: -1 }))
    expect(swiped(initial, 300, 280)).toEqual({ model: initial })
    expect(update(initial, Message.EndedSwipe({ x: 1, y: 1 }), later)).toEqual({ model: initial })
    const panel = update(initial, Message.PressedCoverAll(), later).model
    const covering = swiped(panel, 300, 100)
    expect([covering.outMessage, covering.model.opened]).toMatchObject([undefined, { at: "2026-03" }])
    expect(covering.model.swipe).toEqual(Option.none())
  })

  it("a source with too little gives what it has and the panel stays open for the next one", () => {
    const short = run([Message.PressedCoverAll(), Message.ChoseCoverSource({ key: coffee }), Message.Covered()])
    expect(moves(short)).toEqual([
      [{ _tag: "Category", categoryId: coffee }, { _tag: "Category", categoryId: electricity }, dollars(2)]
    ])
    expect(opened(short)).toEqual({ _tag: "Covering", scope: null, at: null, from: "", picking: false, query: "" })
    expect(
      coverFrom(data, run([Message.ChoseCoverSource({ key: coffee })], run([Message.PressedCoverAll()]).model).model)
    ).toMatchObject(Option.some({ chosen: coffee, giving: "$2.00" }))
  })

  it("covering one category from its inspector closes the selection and lists only that category", () => {
    const selected = run([Message.ClickedRow({ categoryId: electricity })]).model
    const shown = inspectorFrom(data, selected)
    expect(shown._tag === "Selection" ? shown.overspent : Option.none()).toEqual(
      Option.some({ categoryId: electricity, by: "$15.00" })
    )
    const notOver = inspectorFrom(data, run([Message.ClickedRow({ categoryId: groceries })]).model)
    expect(notOver._tag === "Selection" ? notOver.overspent : Option.some("x")).toEqual(Option.none())
    const one = run([Message.PressedCover({ categoryId: electricity })], selected)
    expect(one.model.selected).toEqual([])
    expect(Option.map(coverFrom(data, one.model), (panel) => [panel.lines, panel.left])).toEqual(
      Option.some([[{ name: "⚡ Electricity", short: "-$15.00" }], "$15.00"])
    )
  })

  it("with nothing to cover from it sends nothing, and messages outside the panel change nothing", () => {
    const broke = {
      groups: data.groups,
      ahead: [],
      month: {
        ...data.month,
        leftover: dollars(0),
        inflows: dollars(0),
        categories: data.month.categories.map((entry) =>
          entry.available > 0 ? { ...entry, available: dollars(0) } : entry
        )
      }
    }

    const panel = update(initial, Message.PressedCoverAll(), broke)
    const pressed = update(panel.model, Message.Covered(), broke)
    expect([pressed.outMessage, pressed.model.opened._tag]).toEqual([undefined, "Covering"])
    expect(coverFrom(broke, panel.model)).toMatchObject(
      Option.some({ any: false, shown: "", chosen: "", giving: "$0.00" })
    )

    const searchingBroke = update(
      update(panel.model, Message.OpenedCoverPicker(), broke).model,
      Message.SearchedCover({ text: "x" }),
      broke
    ).model

    expect(update(searchingBroke, Message.ChoseFirstCover({ orClose: false }), broke).model).toEqual(searchingBroke)
    expect(coverFrom(data, initial)).toEqual(Option.none())
    expect(update(initial, Message.OpenedCoverPicker(), data).model.opened).toEqual({ _tag: "Closed" })
    expect(run([Message.Covered()]).model).toEqual(initial)
    expect(run([Message.ChoseCoverSource({ key: coffee })]).model).toEqual(initial)
    expect(run([Message.ChoseFirstCover({ orClose: true })]).model).toEqual(initial)
  })
})
