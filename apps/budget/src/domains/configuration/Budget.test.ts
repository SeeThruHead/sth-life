import { describe, expect, it } from "vitest"
import { Schema } from "effect"
import {
  BeforeBudget,
  BudgetExists,
  BudgetName,
  BudgetNameInput,
  Currency,
  NoBudget,
  Position,
  budgets,
  nextPosition,
  shown
} from "./Budget.ts"
import { AccountName } from "./Account.ts"
import { CategoryName, GroupName } from "./Category.ts"
import { AccountId } from "../../kernel/Ids.ts"
import { Month } from "../../kernel/Month.ts"
import { CategoryNotFound, GroupNotFound } from "./Category.ts"
import { CategoryGroupId, CategoryId } from "../../kernel/Ids.ts"

const id = (n: number) => `01900000-0000-7000-8000-00000000000${n}`

describe("budget setup", () => {
  it("a new item goes after the last one, and the first item is at one", () => {
    expect(nextPosition([Position.make(2), Position.make(5), Position.make(3)])).toBe(6)
    expect(nextPosition([])).toBe(1)
  })

  it("each refusal says what is missing or already there", () => {
    expect(new NoBudget().message).toBe("There's no budget yet; create one first")
    expect(new BudgetExists().message).toBe("The budget already exists")
    expect(new GroupNotFound({ groupId: CategoryGroupId.make("01900000-0000-7000-8000-000000000001") }).message).toBe(
      "That category group doesn't exist"
    )
    expect(new CategoryNotFound({ categoryId: CategoryId.make("01900000-0000-7000-8000-000000000002") }).message).toBe(
      "That category doesn't exist"
    )
  })

  it("hidden groups and categories and closed accounts are left out unless asked for", () => {
    const account = (n: number, closed: boolean) => ({
      id: AccountId.make(id(n)),
      name: AccountName.make("A"),
      kind: "checking" as const,
      onBudget: true,
      closed,
      note: ""
    })

    const category = (n: number, hidden: boolean) => ({
      id: CategoryId.make(id(n)),
      name: CategoryName.make("C"),
      hidden
    })

    const group = (n: number, hidden: boolean) => ({
      id: CategoryGroupId.make(id(n)),
      name: GroupName.make("G"),
      hidden,
      categories: [category(5, false), category(6, true)]
    })

    const setup = {
      name: BudgetName.make("Home"),
      currency: Currency.make("CAD"),
      firstMonth: Month.make("2026-10"),
      enteredCleared: true,
      accounts: [account(1, false), account(2, true)],
      groups: [group(3, false), group(4, true)]
    }

    const visible = shown(setup, false)
    expect(visible.accounts.map((entry) => entry.id)).toEqual([id(1)])
    expect(visible.groups.map((entry) => [entry.id, entry.categories.map((child) => child.id)])).toEqual([
      [id(3), [id(5)]]
    ])
    expect(shown(setup, true)).toBe(setup)
  })

  it("a month holds money only from the budget's first month on", () => {
    expect([
      budgets(Month.make("2026-10"), Month.make("2026-10")),
      budgets(Month.make("2026-10"), Month.make("2027-01"))
    ]).toEqual([true, true])
    expect(budgets(Month.make("2026-10"), Month.make("2026-09"))).toBe(false)
    expect(new BeforeBudget({ month: Month.make("2020-01"), firstMonth: Month.make("2026-10") }).message).toBe(
      "The budget starts in 2026-10, so 2020-01 can't hold money"
    )
  })

  it("a typed budget name is trimmed, and a blank one is refused", () => {
    expect(Schema.decodeSync(BudgetNameInput)("  Home  ")).toBe("Home")
    expect(() => Schema.decodeSync(BudgetNameInput)("   ")).toThrow("Name the budget")
  })
})
