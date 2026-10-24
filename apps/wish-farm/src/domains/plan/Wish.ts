import { Schema } from "effect"
import { Day } from "@sth-life/kernel/Day.ts"
import { ExpenseId, WishId } from "../../kernel/Ids.ts"
import { Cents } from "../../kernel/Money.ts"

export const WishName = Schema.String.check(
  Schema.isTrimmed({ message: "Remove the spaces at the start and end" }),
  Schema.isNonEmpty({ message: "Name the wish" }),
  Schema.isMaxLength(80, { message: "Use 80 characters or fewer" })
).pipe(Schema.brand("WishName"))
export type WishName = typeof WishName.Type

export const WishCost = Schema.Union([
  Schema.TaggedStruct("Fixed", { amount: Cents }),
  Schema.TaggedStruct("PaysOff", { expenseId: ExpenseId })
])
export type WishCost = typeof WishCost.Type

export const Priority = Schema.Int.check(Schema.isGreaterThanOrEqualTo(1)).pipe(Schema.brand("Priority"))
export type Priority = typeof Priority.Type

export const Wish = Schema.Struct({
  id: WishId,
  name: WishName,
  cost: WishCost,
  priority: Priority,
  deadline: Schema.optionalKey(Day),
  after: Schema.Array(WishId)
})
export type Wish = typeof Wish.Type

export class WishNotFound extends Schema.TaggedError<WishNotFound, { readonly brand: unique symbol }>()(
  "WishNotFound",
  { wishId: WishId }
) {
  override get message() {
    return "That wish isn't on the list"
  }
}
