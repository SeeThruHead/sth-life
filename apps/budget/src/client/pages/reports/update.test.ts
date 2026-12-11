import { describe, expect, it } from "vitest"
import { PayeeId } from "../../../kernel/Ids.ts"
import { dollars } from "../../../kernel/Money.ts"
import { categoryId, groupId } from "../../sample/budget.ts"
import { Month } from "../../../kernel/Month.ts"
import { incomeExpense } from "../../../domains/transactions/IncomeExpense.ts"
import { incomeExpenseFrom, incomeExpenseProps, shortMonth } from "./props.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { CategoryGroupId, CategoryId } from "../../../kernel/Ids.ts"
import { Message, initial, update } from "./update.ts"

const run = (messages: ReadonlyArray<Message>) =>
  messages.reduce((model, message) => update(model, message).model, initial)

const acme = PayeeId.make("01900000-0000-7000-8000-d00000000001")
const rent = categoryId(1)
const bills = groupId(1)

describe("income vs expense page", () => {
  it("groups fold one at a time, all at once, and all open again", () => {
    expect(run([Message.Toggled({ key: "bills" })]).collapsed).toEqual(["bills"])
    expect(run([Message.Toggled({ key: "bills" }), Message.Toggled({ key: "bills" })]).collapsed).toEqual([])
    expect(run([Message.CollapsedAll({ keys: ["bills", "fun"] })]).collapsed).toEqual(["bills", "fun"])
    expect(run([Message.CollapsedAll({ keys: ["bills"] }), Message.ExpandedAll()]).collapsed).toEqual([])
  })

  it("amounts read as money, losses are marked, months are short, and the savings ratio is a percent", () => {
    const january = Month.make("2026-01")
    const february = Month.make("2026-02")

    const report = incomeExpense(
      [january, february],
      [{ month: january, key: acme, amount: dollars(1000) }],
      [{ month: february, key: rent, amount: dollars(-500) }],
      [{ id: bills, name: "Bills", categories: [{ id: rent, name: "Rent" }] }],
      () => "ACME"
    )

    const shown = incomeExpenseProps(report, { collapsed: [bills] })

    expect(shown.months).toEqual(["Jan 2026", "Feb 2026"])
    expect(shown.net.months).toEqual([
      { text: "$1,000.00", negative: false },
      { text: "-$500.00", negative: true }
    ])
    expect(shown.savings).toEqual(["100%", "", "50%", "50%"])
    expect(shown.groups.map((group) => [group.name, group.collapsed, group.categories.length])).toEqual([
      ["Bills", true, 1]
    ])
    expect(shortMonth("September 2026")).toBe("Sep 2026")
  })
})

describe("income vs expense from the budget", () => {
  it("sets income from the register against each category's spending, month by month", () => {
    const food = CategoryId.make("01900000-0000-7000-8000-c00000000021")

    const fromBudget = incomeExpenseFrom({
      firstMonth: Month.make("2026-10"),
      today: Day.make("2026-10-24"),
      groups: [
        {
          id: CategoryGroupId.make("01900000-0000-7000-8000-b00000000021"),
          name: "Bills",
          categories: [{ id: food, name: "Food" }]
        }
      ],
      transactions: [
        {
          date: Day.make("2026-10-02"),
          payee: "Employer",
          assignment: { _tag: "ReadyToAssign" },
          amount: dollars(3000)
        }
      ],
      activity: [{ month: Month.make("2026-10"), key: food, amount: dollars(-200) }]
    })

    expect([fromBudget.income.map((row) => row.name), fromBudget.net.total]).toEqual([["Employer"], dollars(2800)])
  })
})
