import type { Day } from "@sth-life/kernel/Day.ts"
import { cents } from "../../kernel/Money.ts"
import type { Cents } from "../../kernel/Money.ts"
import { keyOf } from "./Proposal.ts"
import type { BudgetCategory, BudgetSchedule, BudgetSnapshot, Target, WishCategory } from "./Snapshot.ts"

export type Wanted = { readonly name: string; readonly thisMonth: Cents; readonly paidFrom?: string | null }

export type Assigned = { readonly categoryId: string; readonly name: string; readonly thisMonth: Cents }

export type Change =
  | { readonly _tag: "SetTarget"; readonly categoryId: string; readonly name: string; readonly target: Target | null }
  | { readonly _tag: "Unschedule"; readonly id: string; readonly name: string }
  | { readonly _tag: "MoveCategory"; readonly categoryId: string; readonly groupId: string; readonly name: string }

export type SyncPlan = { readonly changes: ReadonlyArray<Change> }

const prefix = "Wish Farm: "

export const madeByWishFarm = (memo: string): boolean => memo.startsWith(prefix)

type Current = Pick<BudgetSnapshot, "schedules" | "wishCategories" | "completeGroupId" | "categories">

const sameTarget = (now: Target | null, want: Target | null): boolean => {
  if (now === null || want === null) return now === want

  return now.amount === want.amount && now.by === want.by
}

const assignedIn = (category: WishCategory, month: Day): number =>
  Math.max(0, category.months.find((each) => each.month === month)?.assigned ?? 0)

const targetFor = (wish: Wanted, category: WishCategory, month: Day): Target | null =>
  wish.thisMonth > 0 ? { amount: cents(assignedIn(category, month) + wish.thisMonth), by: null } : null

const targetChange =
  (current: Current, month: Day) =>
  (wish: Wanted): ReadonlyArray<Change> => {
    const category = current.wishCategories.find(
      (each) => each.group === "farm" && keyOf(each.name) === keyOf(wish.name)
    )

    if (category === undefined) return []
    const target = targetFor(wish, category, month)

    if (sameTarget(category.target, target)) return []

    return [{ _tag: "SetTarget", categoryId: category.categoryId, name: wish.name, target }]
  }

const assignedChange =
  (categories: ReadonlyArray<BudgetCategory>) =>
  (assigned: Assigned): ReadonlyArray<Change> => {
    const category = categories.find((each) => each.categoryId === assigned.categoryId)

    if (category === undefined) return []
    const target = assigned.thisMonth > 0 ? { amount: assigned.thisMonth, by: null } : null

    if (sameTarget(category.target, target)) return []

    return [{ _tag: "SetTarget", categoryId: category.categoryId, name: assigned.name, target }]
  }

const ending =
  (groupId: string | null) =>
  (schedule: BudgetSchedule): ReadonlyArray<Change> => [
    ...(groupId === null || schedule.categoryId === null
      ? []
      : [{ _tag: "MoveCategory" as const, categoryId: schedule.categoryId, groupId, name: schedule.categoryName }]),
    { _tag: "Unschedule", id: schedule.id, name: schedule.categoryName }
  ]

const paidFromOf = (wish: Wanted): string | null => wish.paidFrom ?? null

const ownShare = (wish: Wanted): Wanted => (paidFromOf(wish) === null ? wish : { ...wish, thisMonth: cents(0) })

const repaying = (wanted: ReadonlyArray<Wanted>): ReadonlyArray<Assigned> =>
  wanted.flatMap((wish) => {
    const categoryId = paidFromOf(wish)

    return categoryId === null ? [] : [{ categoryId, name: wish.name, thisMonth: wish.thisMonth }]
  })

const together = (assigned: ReadonlyArray<Assigned>): ReadonlyArray<Assigned> =>
  assigned
    .filter((each, index) => assigned.findIndex((other) => other.categoryId === each.categoryId) === index)
    .map((first) => ({
      ...first,
      thisMonth: cents(
        assigned.filter((each) => each.categoryId === first.categoryId).reduce((sum, each) => sum + each.thisMonth, 0)
      )
    }))

export const syncPlan = (
  wanted: ReadonlyArray<Wanted>,
  current: Current,
  month: Day,
  over: ReadonlyArray<string> = [],
  assigned: ReadonlyArray<Assigned> = []
): SyncPlan => ({
  changes: [
    ...wanted.map(ownShare).flatMap(targetChange(current, month)),
    ...together([...assigned, ...repaying(wanted)]).flatMap(assignedChange(current.categories)),
    ...current.schedules
      .filter((each) => madeByWishFarm(each.memo))
      .map((each): Change => ({ _tag: "Unschedule", id: each.id, name: each.payee })),
    ...current.schedules.filter((each) => over.includes(each.id)).flatMap(ending(current.completeGroupId))
  ]
})
