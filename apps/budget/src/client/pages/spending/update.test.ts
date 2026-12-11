import { CategoryGroupId, CategoryId } from "../../../kernel/Ids.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { Option } from "effect"
import { describe, expect, it } from "vitest"
import { dollars } from "../../../kernel/Money.ts"
import { categoryId, groupId } from "../../sample/budget.ts"
import { Month } from "../../../kernel/Month.ts"
import { incomeExpense } from "../../../domains/transactions/IncomeExpense.ts"
import { spendingReport } from "../../../domains/transactions/Spending.ts"
import { spendingFrom, spendingProps } from "./props.ts"
import { Message, initial, update } from "./update.ts"

const january = Month.make("2026-01")
const rent = categoryId(1)
const groceries = categoryId(2)
const bills = groupId(1)
const living = groupId(2)

const report = spendingReport(
  incomeExpense(
    [january],
    [],
    [
      { month: january, key: rent, amount: dollars(-750) },
      { month: january, key: groceries, amount: dollars(-250) }
    ],
    [
      { id: bills, name: "Bills", categories: [{ id: rent, name: "Rent" }] },
      { id: living, name: "Living", categories: [{ id: groceries, name: "Groceries" }] }
    ],
    () => "nobody"
  )
)

describe("spending page", () => {
  it("starts on all groups as a donut, opens a group to its categories, goes back, and switches to bars", () => {
    const all = spendingProps(report, initial)
    expect([all.title, all.total, all.perMonth, all.view]).toEqual(["All groups", "$1,000.00", "$1,000.00", "donut"])
    expect(all.slices.map((slice) => [slice.name, slice.amount, slice.percent, slice.width])).toEqual([
      ["Bills", "$750.00", "75%", "75%"],
      ["Living", "$250.00", "25%", "25%"]
    ])
    expect(all.slices[0]?.onPress).toEqual(Option.some(Message.Opened({ key: bills })))
    expect(all.back).toEqual(Option.none())
    expect(all.show("bars")).toEqual(Message.Showed({ view: "bars" }))

    const opened = update(initial, Message.Opened({ key: living })).model
    const livingShown = spendingProps(report, opened)
    expect([livingShown.title, livingShown.total, livingShown.perMonth]).toEqual(["Living", "$250.00", "$250.00"])
    expect(livingShown.slices.map((slice) => [slice.name, slice.percent, slice.onPress])).toEqual([
      ["Groceries", "100%", Option.none()]
    ])
    expect(livingShown.back).toEqual(Option.some(Message.WentBack()))
    expect(update(opened, Message.WentBack()).model.group).toBeNull()
    expect(update(initial, Message.Showed({ view: "bars" })).model.view).toBe("bars")
    expect(spendingProps(report, { group: "gone", view: "donut" }).title).toBe("All groups")
  })
})

describe("spending from the budget", () => {
  it("adds up each category's spending from the first month to today's, by group", () => {
    const food = CategoryId.make("01900000-0000-7000-8000-c00000000001")
    const games = CategoryId.make("01900000-0000-7000-8000-c00000000002")

    const fromBudget = spendingFrom({
      firstMonth: Month.make("2026-09"),
      today: Day.make("2026-10-24"),
      groups: [
        {
          id: CategoryGroupId.make("01900000-0000-7000-8000-b00000000001"),
          name: "Bills",
          categories: [{ id: food, name: "Groceries" }]
        },
        {
          id: CategoryGroupId.make("01900000-0000-7000-8000-b00000000002"),
          name: "Fun",
          categories: [{ id: games, name: "Games" }]
        }
      ],
      activity: [
        { month: Month.make("2026-09"), key: food, amount: dollars(-100) },
        { month: Month.make("2026-10"), key: food, amount: dollars(-200) },
        { month: Month.make("2026-10"), key: games, amount: dollars(-100) }
      ]
    })

    expect([fromBudget.total, fromBudget.perMonth]).toEqual([dollars(400), dollars(200)])
    expect(fromBudget.groups.map((group) => [group.name, group.amount])).toEqual([
      ["Bills", dollars(300)],
      ["Fun", dollars(100)]
    ])
  })
})
