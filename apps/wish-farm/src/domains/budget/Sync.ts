import type { Cents } from "../../kernel/Money.ts"
import { keyOf } from "./Proposal.ts"
import type { BudgetSnapshot, Target } from "./Snapshot.ts"

export type Wanted = { readonly name: string; readonly thisMonth: Cents }

export type Change =
  | { readonly _tag: "SetTarget"; readonly categoryId: string; readonly name: string; readonly target: Target | null }
  | { readonly _tag: "Unschedule"; readonly id: string; readonly name: string }

export type SyncPlan = { readonly changes: ReadonlyArray<Change> }

const prefix = "Wish Farm: "

export const madeByWishFarm = (memo: string): boolean => memo.startsWith(prefix)

type Current = Pick<BudgetSnapshot, "schedules" | "wishCategories">

const sameTarget = (now: Target | null, want: Target | null): boolean => {
  if (now === null || want === null) return now === want

  return now.amount === want.amount && now.by === want.by
}

const targetFor = (wish: Wanted): Target | null => (wish.thisMonth > 0 ? { amount: wish.thisMonth, by: null } : null)

const targetChange =
  (current: Current) =>
  (wish: Wanted): ReadonlyArray<Change> => {
    const category = current.wishCategories.find(
      (each) => each.group === "farm" && keyOf(each.name) === keyOf(wish.name)
    )
    const target = targetFor(wish)
    if (category === undefined || sameTarget(category.target, target)) return []

    return [{ _tag: "SetTarget", categoryId: category.categoryId, name: wish.name, target }]
  }

export const syncPlan = (wanted: ReadonlyArray<Wanted>, current: Current): SyncPlan => ({
  changes: [
    ...wanted.flatMap(targetChange(current)),
    ...current.schedules
      .filter((each) => madeByWishFarm(each.memo))
      .map((each): Change => ({ _tag: "Unschedule", id: each.id, name: each.payee }))
  ]
})
