import { assert, describe, it } from "@effect/vitest"
import { CategoryGroupId, CategoryId } from "../../kernel/Ids.ts"
import { dollars } from "../../kernel/Money.ts"
import { Month } from "../../kernel/Month.ts"
import { CategoryName, GroupName } from "../../domains/configuration/Category.ts"
import type { Category, CategoryGroup } from "../../domains/configuration/Category.ts"
import type { BudgetMonth } from "../../domains/transactions/BudgetMonth.ts"
import { monthView } from "./MonthView.ts"

const october = Month.make("2026-10")
const food = CategoryGroupId.make("01900000-0000-7000-8000-0000000000a1")
const archive = CategoryGroupId.make("01900000-0000-7000-8000-0000000000a2")
const eatingOut = CategoryId.make("01900000-0000-7000-8000-0000000000b1")
const groceries = CategoryId.make("01900000-0000-7000-8000-0000000000b2")
const oldGym = CategoryId.make("01900000-0000-7000-8000-0000000000b3")
const boat = CategoryId.make("01900000-0000-7000-8000-0000000000b4")

const category = (id: CategoryId, name: string, hidden = false): Category => ({
  id,
  name: CategoryName.make(name),
  hidden,
  note: "",
  target: null
})

const groups: ReadonlyArray<CategoryGroup> = [
  {
    id: food,
    name: GroupName.make("Food"),
    hidden: false,
    categories: [category(eatingOut, "Eating out"), category(groceries, "Groceries"), category(oldGym, "Gym", true)]
  },
  { id: archive, name: GroupName.make("Archive"), hidden: true, categories: [category(boat, "Boat")] }
]

const budget: BudgetMonth = {
  month: october,
  leftover: dollars(100),
  inflows: dollars(2000),
  categories: [
    { categoryId: eatingOut, assigned: dollars(300), activity: dollars(-120), available: dollars(230) },
    { categoryId: oldGym, assigned: dollars(50), activity: dollars(0), available: dollars(50) },
    { categoryId: boat, assigned: dollars(10), activity: dollars(0), available: dollars(10) }
  ],
  lastMonth: [],
  spending: []
}

describe("MonthView", () => {
  it("lists the shown groups and categories in order with what each assigned, spent and has left, beside Ready to Assign", () => {
    assert.deepStrictEqual(monthView(groups, budget), {
      month: october,
      readyToAssign: dollars(1740),
      groups: [
        {
          groupId: food,
          name: GroupName.make("Food"),
          categories: [
            {
              categoryId: eatingOut,
              name: CategoryName.make("Eating out"),
              assigned: dollars(300),
              activity: dollars(-120),
              available: dollars(230)
            },
            {
              categoryId: groceries,
              name: CategoryName.make("Groceries"),
              assigned: dollars(0),
              activity: dollars(0),
              available: dollars(0)
            }
          ]
        }
      ]
    })
  })
})
