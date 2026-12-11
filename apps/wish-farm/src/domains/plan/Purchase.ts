import { Schema, Struct } from "effect"
import * as Private from "@sth-life/framework/Private.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { monthStart } from "../../kernel/Calendar.ts"
import { WishId } from "../../kernel/Ids.ts"
import { cents, SignedCents } from "../../kernel/Money.ts"
import type { Cents } from "../../kernel/Money.ts"
import { assignedIn } from "./Expense.ts"
import type { Expense } from "./Expense.ts"
import type { Wish, WishName } from "./Wish.ts"

export const TaggedPurchase = Schema.Struct({
  lineId: Schema.String,
  day: Day,
  amount: SignedCents,
  memo: Private.name(Schema.String)
})

export type TaggedPurchase = typeof TaggedPurchase.Type

export const PurchasePick = Schema.Struct({ lineId: Schema.String, wishId: WishId })

export type PurchasePick = typeof PurchasePick.Type

export type SpentLine = {
  readonly lineId: string
  readonly day: Day
  readonly spent: SignedCents
  readonly memo: string
  readonly categoryId: string | null
}

export type BoughtPurchase = {
  readonly wishId: WishId
  readonly lineIds: ReadonlyArray<string>
  readonly on: Day
  readonly amount: Cents
  readonly categoryId: string
  readonly categoryName: string
  readonly own: boolean
}

type Candidate = { readonly id: WishId; readonly name: WishName }

type Category = { readonly categoryId: string; readonly name: string }

export type Matching = {
  readonly lines: ReadonlyArray<SpentLine>
  readonly wishes: ReadonlyArray<Candidate>
  readonly picks: ReadonlyArray<PurchasePick>
  readonly categories: ReadonlyArray<Category>
  readonly ownCategory: (wishName: string) => string | undefined
}

export type Matched = {
  readonly bought: ReadonlyArray<BoughtPurchase>
  readonly unmatched: ReadonlyArray<TaggedPurchase>
}

const tag = /(?:^|\s)#(?:wf|wishfarm)\b(.*)$/iu

const wordsOf = (text: string): ReadonlyArray<string> =>
  text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word !== "")

export const tagWords = (memo: string): ReadonlyArray<string> | null => {
  const found = tag.exec(memo)

  return found === null ? null : wordsOf(found.slice(1).join(""))
}

const holds = (words: ReadonlyArray<string>, name: string): boolean => {
  const named = wordsOf(name)

  return words.length > 0 && words.every((word) => named.some((each) => each.startsWith(word)))
}

const wishFor = (matching: Matching, line: SpentLine, words: ReadonlyArray<string>): WishId | undefined => {
  const picked = matching.picks.find((pick) => pick.lineId === line.lineId)?.wishId

  if (matching.wishes.some((wish) => wish.id === picked)) return picked
  const candidates = matching.wishes.filter((wish) => holds(words, wish.name))

  return candidates.filter(() => candidates.length === 1).map((wish) => wish.id)[0]
}

type Tagged = { readonly line: SpentLine; readonly wishId: WishId | undefined }

const categoryNameOf = (categories: ReadonlyArray<Category>, categoryId: string | null): string => {
  if (categoryId === null) return "Uncategorized"

  return categories.find((each) => each.categoryId === categoryId)?.name ?? "a category YNAB no longer lists"
}

const boughtFor = (matching: Matching, wish: Candidate, lines: ReadonlyArray<SpentLine>): BoughtPurchase | null => {
  const total = lines.reduce((sum, each) => sum + each.spent, 0)
  const largest = lines.reduce((best, each) => (each.spent > best.spent ? each : best))

  if (total <= 0) return null

  return {
    wishId: wish.id,
    lineIds: lines.map((each) => each.lineId),
    on: lines.reduce((first, each) => (each.day < first ? each.day : first), largest.day),
    amount: cents(total),
    categoryId: largest.categoryId ?? "",
    categoryName: categoryNameOf(matching.categories, largest.categoryId),
    own: largest.categoryId !== null && largest.categoryId === matching.ownCategory(wish.name)
  }
}

export const matchPurchases = (matching: Matching): Matched => {
  const tagged = matching.lines.flatMap((line): ReadonlyArray<Tagged> => {
    const words = tagWords(line.memo)

    return words === null ? [] : [{ line, wishId: wishFor(matching, line, words) }]
  })

  return {
    bought: matching.wishes.flatMap((wish) => {
      const lines = tagged.filter((each) => each.wishId === wish.id).map((each) => each.line)
      const bought = lines.length === 0 ? null : boughtFor(matching, wish, lines)

      return bought === null ? [] : [bought]
    }),
    unmatched: tagged
      .filter((each) => each.wishId === undefined)
      .map(({ line }) => ({ lineId: line.lineId, day: line.day, amount: line.spent, memo: line.memo }))
  }
}

export type MonthAssigned = { readonly month: Day; readonly assigned: number }

export const extraAssigned = (months: ReadonlyArray<MonthAssigned>, dueIn: (month: Day) => number, from: Day): Cents =>
  cents(
    months
      .filter((each) => each.month >= monthStart(from))
      .reduce((sum, each) => sum + Math.max(0, each.assigned - dueIn(each.month)), 0)
  )

export type Owed = {
  readonly wishId: WishId
  readonly categoryId: string
  readonly owed: Cents
  readonly on: Day
}

type Shared = { readonly used: ReadonlyMap<string, number>; readonly shares: ReadonlyMap<WishId, Cents> }

const earliest = (owed: ReadonlyArray<Owed>, of: Owed): Day =>
  owed
    .filter((each) => each.categoryId === of.categoryId)
    .reduce((first, each) => (each.on < first ? each.on : first), of.on)

export const repayments = (
  owed: ReadonlyArray<Owed>,
  extraFor: (categoryId: string, from: Day) => number
): ReadonlyMap<WishId, Cents> =>
  owed.reduce<Shared>(
    (state, each) => {
      const used = state.used.get(each.categoryId) ?? 0
      const share = Math.min(each.owed, Math.max(0, extraFor(each.categoryId, earliest(owed, each)) - used))

      return {
        used: new Map([...state.used, [each.categoryId, used + share]]),
        shares: new Map([...state.shares, [each.wishId, cents(share)]])
      }
    },
    { used: new Map(), shares: new Map() }
  ).shares

export type Settling = {
  readonly wishes: ReadonlyArray<Wish>
  readonly bought: ReadonlyArray<BoughtPurchase>
  readonly expenses: ReadonlyArray<Expense>
  readonly monthsOf: (categoryId: string) => ReadonlyArray<MonthAssigned>
  readonly today: Day
}

export type Settled = {
  readonly wishes: ReadonlyArray<Wish>
  readonly closing: ReadonlyArray<{ readonly id: WishId; readonly on: Day }>
}

const withPurchase =
  (bought: ReadonlyArray<BoughtPurchase>) =>
  (wish: Wish): Wish => {
    const found = bought.find((each) => each.wishId === wish.id)

    if (found === undefined) return wish.bought === undefined ? wish : Struct.omit(wish, ["bought"])

    return { ...wish, bought: Struct.omit(found, ["wishId"]) }
  }

const savedIn = (wish: Wish): number => wish.saved?.amount ?? 0

const owedOf = (wishes: ReadonlyArray<Wish>): ReadonlyArray<Owed> =>
  wishes.flatMap((wish) => {
    const bought = wish.bought

    if (bought === undefined) return []

    if (bought.own) return []

    return [
      { wishId: wish.id, categoryId: bought.categoryId, owed: cents(bought.amount - savedIn(wish)), on: bought.on }
    ]
  })

const dueIn =
  (expenses: ReadonlyArray<Expense>, categoryId: string) =>
  (month: Day): number =>
    assignedIn(expenses, month)
      .filter((each) => each.categoryId === categoryId)
      .reduce((sum, each) => sum + each.thisMonth, 0)

const withShare =
  (shares: ReadonlyMap<WishId, Cents>, today: Day) =>
  (wish: Wish): Wish => {
    const share = shares.get(wish.id) ?? 0

    return share === 0 ? wish : { ...wish, saved: { amount: cents(savedIn(wish) + share), asOf: today } }
  }

const closingOf = (wish: Wish, today: Day): ReadonlyArray<{ readonly id: WishId; readonly on: Day }> => {
  const bought = wish.bought

  if (bought === undefined) return []

  if (savedIn(wish) < bought.amount) return []

  return [{ id: wish.id, on: bought.own ? bought.on : today }]
}

export const settle = (settling: Settling): Settled => {
  const bought = settling.wishes.map(withPurchase(settling.bought))

  const shares = repayments(owedOf(bought), (categoryId, from) =>
    settling.expenses.some((expense) => expense.categoryId === categoryId)
      ? extraAssigned(settling.monthsOf(categoryId), dueIn(settling.expenses, categoryId), from)
      : 0
  )

  const wishes = bought.map(withShare(shares, settling.today))

  return { wishes, closing: wishes.flatMap((wish) => closingOf(wish, settling.today)) }
}
