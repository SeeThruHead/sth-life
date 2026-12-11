import type { Day } from "@sth-life/kernel/Day.ts"
import { cents } from "../../kernel/Money.ts"
import type { Cents } from "../../kernel/Money.ts"
import type { Target, WishCategory } from "./Snapshot.ts"

export type PlannedWish = { readonly name: string; readonly cost: Cents | null; readonly fundedOn: Day | null }

export type TargetChange = {
  readonly categoryId: string
  readonly name: string
  readonly now: Target | null
  readonly want: Target | null
}

export type Proposals = {
  readonly changes: ReadonlyArray<TargetChange>
  readonly missing: ReadonlyArray<string>
  readonly extra: ReadonlyArray<string>
}

export const keyOf = (name: string): string =>
  name
    .trim()
    .toLowerCase()
    .replaceAll(/["'\u201C\u201D\u2033]/g, "")
    .replace(/\s+-\s+[\d,.]+$/, "")

const sameTarget = (a: Target | null, b: Target | null): boolean => {
  if (a === null) return b === null

  if (b === null) return false

  return a.amount === b.amount && a.by === b.by
}

const nextFunding = (wishes: ReadonlyArray<PlannedWish>): Day | null =>
  wishes.reduce<Day | null>((soonest, wish) => {
    if (wish.fundedOn === null) return soonest

    if (wish.cost === null) return soonest

    return soonest === null || wish.fundedOn < soonest ? wish.fundedOn : soonest
  }, null)

const wantOf = (wish: PlannedWish | undefined, next: Day | null): Target | null => {
  if (wish === undefined) return null

  if (wish.cost === null) return null

  return wish.fundedOn !== null && wish.fundedOn === next ? { amount: wish.cost, by: wish.fundedOn } : null
}

export const savedSince = (category: WishCategory, since: Day | undefined): Cents => {
  const counted = category.months.filter((each) => since !== undefined && each.month >= since)
  const first = counted[0]

  if (first === undefined) return category.balance

  return cents(first.heldBefore + counted.reduce((sum, each) => sum + each.assigned, 0))
}

export const farmCategoryOf =
  (categories: ReadonlyArray<WishCategory>) =>
  (wishName: string): string | undefined =>
    categories.find((each) => each.group === "farm" && keyOf(each.name) === keyOf(wishName))?.categoryId

export const savedIn =
  (categories: ReadonlyArray<WishCategory>) =>
  (wishName: string, since: Day | undefined): Cents | undefined => {
    const category = categories.find((each) => each.group === "farm" && keyOf(each.name) === keyOf(wishName))

    return category === undefined ? undefined : savedSince(category, since)
  }

export const proposalsFor = (
  wishes: ReadonlyArray<PlannedWish>,
  categories: ReadonlyArray<WishCategory>
): Proposals => {
  const farm = categories.filter((category) => category.group === "farm")
  const next = nextFunding(wishes)
  const wishFor = (category: WishCategory) => wishes.find((wish) => keyOf(wish.name) === keyOf(category.name))
  const farmKeys = new Set(farm.map((category) => keyOf(category.name)))

  return {
    changes: farm.flatMap((category) => {
      const want = wantOf(wishFor(category), next)

      return sameTarget(category.target, want)
        ? []
        : [{ categoryId: category.categoryId, name: category.name, now: category.target, want }]
    }),
    missing: wishes.filter((wish) => !farmKeys.has(keyOf(wish.name))).map((wish) => wish.name),
    extra: farm.filter((category) => wishFor(category) === undefined).map((category) => category.name)
  }
}
