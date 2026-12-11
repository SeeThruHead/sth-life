import type { MonthDetail } from "@sth-life/budget-contract/Budget.ts"
import type { Month } from "../../kernel/Month.ts"
import type { CategoryStanding, Standing } from "../../domains/transactions/TransactionsRepo.ts"
import type { Difference, YnabPlan } from "../../domains/ynab/Plan.ts"
import { monthOfYnab } from "../../domains/ynab/Plan.ts"
import { accountIdOf, categoryIdOf, copiedGroups, liveCategories } from "./Copy.ts"

type Compared = Omit<Difference, "ynab" | "budget"> & { readonly ynab: number; readonly budget: number }

const differing = (compared: ReadonlyArray<Compared>): ReadonlyArray<Difference> =>
  compared.filter((each) => each.ynab !== each.budget)

const accountDifferences = (plan: YnabPlan, standing: Standing): ReadonlyArray<Difference> =>
  plan.accounts
    .filter((account) => !account.deleted)
    .flatMap((account) => {
      const found = standing.accounts.find((each) => each.accountId === accountIdOf(account.id))

      const compared: ReadonlyArray<Compared> = [
        { what: "account", name: account.name, field: "balance", ynab: account.balance, budget: found?.working ?? 0 },
        {
          what: "account",
          name: account.name,
          field: "cleared",
          ynab: account.cleared_balance ?? account.balance,
          budget: found?.cleared ?? 0
        }
      ]

      return differing(compared)
    })

type Figures = { readonly assigned: number; readonly activity: number; readonly available: number }

const quiet: Figures = { assigned: 0, activity: 0, available: 0 }

const figuresIn = (found: CategoryStanding | undefined, month: Month): Figures => {
  if (found === undefined) return quiet

  if (found.month === month) return found

  return { ...quiet, available: Math.max(found.available, 0) }
}

const categoryDifferences = (
  plan: YnabPlan,
  detail: MonthDetail,
  month: Month,
  standing: Standing
): ReadonlyArray<Difference> => {
  const copied = new Set(copiedGroups(plan).flatMap((group) => liveCategories(group).map((category) => category.id)))

  return detail.categories
    .filter((category) => !category.deleted && copied.has(category.id))
    .flatMap((category) => {
      const budget = figuresIn(
        standing.categories.find((each) => each.categoryId === categoryIdOf(category.id)),
        month
      )

      const compared: ReadonlyArray<Compared> = [
        {
          what: "category",
          name: category.name,
          field: "assigned",
          ynab: category.budgeted,
          budget: budget.assigned
        },
        {
          what: "category",
          name: category.name,
          field: "activity",
          ynab: category.activity,
          budget: budget.activity
        },
        {
          what: "category",
          name: category.name,
          field: "available",
          ynab: category.balance,
          budget: budget.available
        }
      ]

      return differing(compared)
    })
}

const readyDifference = (detail: MonthDetail, standing: Standing): ReadonlyArray<Difference> =>
  differing([
    {
      what: "ready",
      name: "Ready to Assign",
      field: "ready",
      ynab: detail.to_be_budgeted,
      budget: standing.ready._tag === "Some" ? standing.ready.value.ready : 0
    }
  ])

export const audit = (plan: YnabPlan, month: Month, standing: Standing): ReadonlyArray<Difference> => {
  const detail = plan.months.find((each) => monthOfYnab(each.month) === month)
  const accounts = accountDifferences(plan, standing)

  if (detail === undefined) return accounts

  return [...accounts, ...categoryDifferences(plan, detail, month, standing), ...readyDifference(detail, standing)]
}
