import { Schema } from "effect"
import * as Private from "@sth-life/framework/Private.ts"
import { Month } from "../../kernel/Month.ts"
import { Account } from "./Account.ts"
import { GroupEntry } from "./Category.ts"

export const BudgetName = Schema.String.check(
  Schema.isNonEmpty({ message: "Name the budget" }),
  Schema.isMaxLength(50, { message: "Use 50 characters or fewer" })
).pipe(Schema.brand("BudgetName"), Private.name)
export type BudgetName = typeof BudgetName.Type

export const BudgetNameInput = Schema.Trim.pipe(Schema.decodeTo(BudgetName))

export const Currency = Schema.String.check(
  Schema.isPattern(/^[A-Z]{3}$/, { message: "Use a three-letter currency code like CAD" })
).pipe(Schema.brand("Currency"))
export type Currency = typeof Currency.Type

export const Position = Schema.Finite.pipe(Schema.brand("Position"))
export type Position = typeof Position.Type

export const nextPosition = (positions: ReadonlyArray<Position>): Position =>
  Position.make(positions.reduce((highest, position) => Math.max(highest, position), 0) + 1)

export class NoBudget extends Schema.TaggedError<NoBudget, { readonly brand: unique symbol }>()("NoBudget", {}) {
  override get message() {
    return "There's no budget yet; create one first"
  }
}

export class BudgetExists extends Schema.TaggedError<BudgetExists, { readonly brand: unique symbol }>()(
  "BudgetExists",
  {}
) {
  override get message() {
    return "The budget already exists"
  }
}

export const BudgetSetup = Schema.Struct({
  name: BudgetName,
  currency: Currency,
  firstMonth: Month,
  accounts: Schema.Array(Account),
  groups: Schema.Array(GroupEntry)
})
export type BudgetSetup = typeof BudgetSetup.Type

export const shown = (setup: BudgetSetup, withHidden: boolean): BudgetSetup =>
  withHidden
    ? setup
    : {
        ...setup,
        accounts: setup.accounts.filter((account) => !account.closed),
        groups: setup.groups
          .filter((group) => !group.hidden)
          .map((group) => ({ ...group, categories: group.categories.filter((category) => !category.hidden) }))
      }

export const budgets = (firstMonth: Month, month: Month): boolean => month >= firstMonth

export class BeforeBudget extends Schema.TaggedError<BeforeBudget, { readonly brand: unique symbol }>()(
  "BeforeBudget",
  { month: Month, firstMonth: Month }
) {
  override get message() {
    return `The budget starts in ${this.firstMonth}, so ${this.month} can't hold money`
  }
}
