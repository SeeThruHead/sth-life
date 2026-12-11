import { Schema } from "effect"
import * as Private from "@sth-life/framework/Private.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { monthStart } from "../../kernel/Calendar.ts"
import { ExpenseId, WishId } from "../../kernel/Ids.ts"
import { Cents } from "../../kernel/Money.ts"

export const WishName = Schema.String.check(
  Schema.isTrimmed({ message: "Remove the spaces at the start and end" }),
  Schema.isNonEmpty({ message: "Name the wish" }),
  Schema.isMaxLength(80, { message: "Use 80 characters or fewer" })
).pipe(Schema.brand("WishName"), Private.name)

export type WishName = typeof WishName.Type

export const WishNameInput = Schema.Trim.pipe(Schema.decodeTo(WishName))

export const WishCost = Schema.Union([
  Schema.TaggedStruct("Fixed", { amount: Cents }),
  Schema.TaggedStruct("PaysOff", { expenseId: ExpenseId })
])

export type WishCost = typeof WishCost.Type

export const WishKind = Schema.Literals(["treat", "saving"])

export type WishKind = typeof WishKind.Type

export const Saved = Schema.Struct({ amount: Cents, asOf: Day })

export type Saved = typeof Saved.Type

export const Priority = Schema.Int.check(Schema.isGreaterThanOrEqualTo(1)).pipe(Schema.brand("Priority"))

export type Priority = typeof Priority.Type

export const Bought = Schema.Struct({
  on: Day,
  amount: Cents,
  categoryId: Schema.String,
  categoryName: Private.name(Schema.String),
  own: Schema.Boolean,
  lineIds: Schema.Array(Schema.String)
})

export type Bought = typeof Bought.Type

export const Wish = Schema.Struct({
  id: WishId,
  name: WishName,
  cost: WishCost,
  priority: Priority,
  deadline: Schema.optionalKey(Day),
  startsOn: Schema.optionalKey(Day),
  after: Schema.Array(WishId),
  kind: Schema.optionalKey(WishKind),
  saved: Schema.optionalKey(Saved),
  since: Schema.optionalKey(Day),
  transferTo: Schema.optionalKey(Private.name(Schema.String)),
  bought: Schema.optionalKey(Bought)
})

export type Wish = typeof Wish.Type

export const priceOf = (wish: Wish, fixed: number): number => wish.bought?.amount ?? fixed

export const kindOf = (wish: Wish): WishKind => wish.kind ?? (wish.cost._tag === "PaysOff" ? "saving" : "treat")

export const sinceOf = (wish: Wish): Day | undefined =>
  wish.since ?? (wish.saved === undefined ? undefined : monthStart(wish.saved.asOf))

export class WishNotFound extends Schema.TaggedError<WishNotFound, { readonly brand: unique symbol }>()(
  "WishNotFound",
  { wishId: WishId }
) {
  override get message() {
    return "That wish isn't on the list"
  }
}

const paysOff = (wish: Wish, expenseId: ExpenseId, except: WishId | undefined): boolean => {
  if (wish.id === except) return false

  if (wish.cost._tag !== "PaysOff") return false

  return wish.cost.expenseId === expenseId
}

export const payoffTaken = (wishes: ReadonlyArray<Wish>, cost: WishCost, except?: WishId): boolean => {
  if (cost._tag !== "PaysOff") return false

  return wishes.some((wish) => paysOff(wish, cost.expenseId, except))
}

export class PayoffTaken extends Schema.TaggedError<PayoffTaken, { readonly brand: unique symbol }>()("PayoffTaken", {
  expenseId: ExpenseId
}) {
  override get message() {
    return "Another wish already pays off that debt"
  }
}
