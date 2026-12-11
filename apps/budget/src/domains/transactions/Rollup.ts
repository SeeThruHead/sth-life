import type { AccountId, CategoryId } from "../../kernel/Ids.ts"
import { milliunits } from "../../kernel/Money.ts"
import type { Milliunits } from "../../kernel/Money.ts"
import { addMonths, monthsBetween } from "../../kernel/Month.ts"
import type { Month } from "../../kernel/Month.ts"

export type OnCard = { readonly card: AccountId; readonly amount: Milliunits }

export type CategoryEntry = {
  readonly categoryId: CategoryId
  readonly assigned: Milliunits
  readonly activity: Milliunits
  readonly onCards?: ReadonlyArray<OnCard>
}

export type CardLink = { readonly card: AccountId; readonly payment: CategoryId }

export type MonthEntry = {
  readonly month: Month
  readonly inflows: Milliunits
  readonly categories: ReadonlyArray<CategoryEntry>
  readonly cards?: ReadonlyArray<CardLink>
}

export type CategoryRollup = {
  readonly categoryId: CategoryId
  readonly assigned: Milliunits
  readonly activity: Milliunits
  readonly carried: Milliunits
  readonly available: Milliunits
  readonly cashOverspent: Milliunits
  readonly creditOverspent: Milliunits
}

export type MonthRollup = {
  readonly month: Month
  readonly inflows: Milliunits
  readonly assigned: Milliunits
  readonly overspent: Milliunits
  readonly readyCarried: Milliunits
  readonly readyToAssign: Milliunits
  readonly categories: ReadonlyArray<CategoryRollup>
}

const total = (amounts: ReadonlyArray<number>): Milliunits =>
  milliunits(amounts.reduce((sum, amount) => sum + amount, 0))

const zero = milliunits(0)

export type StoredCategory = Omit<CategoryRollup, "cashOverspent">

export const fromStored = (stored: StoredCategory): CategoryRollup => ({
  ...stored,
  cashOverspent: milliunits(Math.max(0, 0 - stored.available) - stored.creditOverspent)
})

const idsOf = (previous: MonthRollup | undefined, entry: MonthEntry): ReadonlyArray<CategoryId> => {
  const before = (previous?.categories ?? []).map((category) => category.categoryId)

  const named = [
    ...entry.categories.map((category) => category.categoryId),
    ...(entry.cards ?? []).map((card) => card.payment)
  ]

  return [...before, ...[...new Set(named)].filter((id) => !before.includes(id))]
}

const entryOf = (entry: MonthEntry, categoryId: CategoryId): CategoryEntry =>
  entry.categories.find((category) => category.categoryId === categoryId) ?? {
    categoryId,
    assigned: zero,
    activity: zero
  }

const carriedOf = (previous: MonthRollup | undefined, categoryId: CategoryId): Milliunits => {
  const before = previous?.categories.find((category) => category.categoryId === categoryId)

  return milliunits(Math.max(before?.available ?? 0, 0))
}

const spentOf = (amount: number): number => Math.max(0, 0 - amount)

type Move = { readonly payment: CategoryId; readonly amount: number }

type Settled = { readonly rollup: CategoryRollup; readonly moves: ReadonlyArray<Move> }

const cardSpending = (entry: CategoryEntry, cards: ReadonlyArray<CardLink>) =>
  cards.flatMap((link) => {
    const net = (entry.onCards ?? [])
      .filter((spend) => spend.card === link.card)
      .reduce((sum, spend) => sum + spend.amount, 0)

    return net === 0 || link.payment === entry.categoryId ? [] : [{ link, net }]
  })

const fundedMoves = (spending: ReadonlyArray<{ readonly link: CardLink; readonly net: number }>, funded: number) =>
  spending.reduce<{ readonly left: number; readonly moves: ReadonlyArray<Move> }>(
    (done, { link, net }) => {
      if (net > 0) return { ...done, moves: [...done.moves, { payment: link.payment, amount: 0 - net }] }
      const moved = Math.min(0 - net, done.left)

      return { left: done.left - moved, moves: [...done.moves, { payment: link.payment, amount: moved }] }
    },
    { left: funded, moves: [] }
  ).moves

const settled = (
  previous: MonthRollup | undefined,
  entry: CategoryEntry,
  cards: ReadonlyArray<CardLink>,
  movedIn: number
): Settled => {
  const carried = carriedOf(previous, entry.categoryId)
  const activity = entry.activity + movedIn
  const available = carried + entry.assigned + activity
  const onCards = entry.onCards ?? []
  const short = Math.max(0, 0 - available)
  const cashSpent = spentOf(entry.activity - onCards.reduce((sum, spend) => sum + spend.amount, 0))

  const credit = Math.min(
    Math.max(0, short - cashSpent),
    onCards.reduce((sum, spend) => sum + spentOf(spend.amount), 0)
  )

  const spending = cardSpending(entry, cards)
  const spentToPayments = spending.reduce((sum, { net }) => sum + spentOf(net), 0)
  const covered = spentToPayments - Math.min(credit, spentToPayments)

  return {
    rollup: {
      categoryId: entry.categoryId,
      assigned: entry.assigned,
      activity: milliunits(activity),
      carried,
      available: milliunits(available),
      cashOverspent: milliunits(short - credit),
      creditOverspent: milliunits(credit)
    },
    moves: fundedMoves(spending, covered)
  }
}

export const nextMonth = (previous: MonthRollup | undefined, entry: MonthEntry): MonthRollup => {
  const cards = entry.cards ?? []
  const payments = cards.map((card) => card.payment)
  const ids = idsOf(previous, entry)

  const spending = ids
    .filter((id) => !payments.includes(id))
    .map((id) => settled(previous, entryOf(entry, id), cards, 0))

  const moves = spending.flatMap((category) => category.moves)

  const paying = ids
    .filter((id) => payments.includes(id))
    .map((id) =>
      settled(
        previous,
        entryOf(entry, id),
        cards,
        moves.filter((move) => move.payment === id).reduce((sum, move) => sum + move.amount, 0)
      )
    )

  const categories = [...spending, ...paying]
    .map((category) => category.rollup)
    .toSorted((first, second) => ids.indexOf(first.categoryId) - ids.indexOf(second.categoryId))

  const assigned = total(categories.map((category) => category.assigned))
  const readyCarried = previous === undefined ? zero : milliunits(previous.readyToAssign - previous.overspent)

  return {
    month: entry.month,
    inflows: entry.inflows,
    assigned,
    overspent: total(categories.map((category) => category.cashOverspent)),
    readyCarried,
    readyToAssign: milliunits(readyCarried + entry.inflows - assigned),
    categories
  }
}

const continued = (start: ReadonlyArray<MonthRollup>, entries: ReadonlyArray<MonthEntry>) =>
  entries.reduce<ReadonlyArray<MonthRollup>>((done, entry) => [...done, nextMonth(done.at(-1), entry)], start)

export const rollup = (entries: ReadonlyArray<MonthEntry>): ReadonlyArray<MonthRollup> => continued([], entries)

export const rollFrom = (
  seed: MonthRollup | undefined,
  entries: ReadonlyArray<MonthEntry>
): ReadonlyArray<MonthRollup> => continued(seed === undefined ? [] : [seed], entries).slice(seed === undefined ? 0 : 1)

export const rollForward = (
  rollups: ReadonlyArray<MonthRollup>,
  entries: ReadonlyArray<MonthEntry>,
  from: Month
): ReadonlyArray<MonthRollup> => {
  const kept = rollups.filter((month) => month.month < from)

  return continued(
    kept,
    entries.filter((entry) => entry.month >= from)
  )
}

export const monthAt = (month: Month, latest: MonthRollup | undefined): MonthRollup | undefined => {
  if (latest === undefined) return undefined

  if (latest.month > month) return undefined

  if (latest.month === month) return latest

  return monthAt(
    month,
    nextMonth(latest, { month: addMonths(latest.month, 1), inflows: milliunits(0), categories: [] })
  )
}

export const carriedTo = (latest: MonthRollup, month: Month): MonthRollup =>
  monthsBetween(addMonths(latest.month, 1), month).reduce<MonthRollup>(
    (done, next) => nextMonth(done, { month: next, inflows: milliunits(0), categories: [] }),
    latest
  )

export const neededLater = (own: number, later: ReadonlyArray<number>): Milliunits =>
  milliunits(Math.max(0, own - Math.min(own, ...later)))

export const assignedLater = (rollups: ReadonlyArray<MonthRollup>, month: Month): Milliunits =>
  neededLater(
    rollups.find((rolled) => rolled.month === month)?.readyToAssign ?? 0,
    rollups.filter((rolled) => rolled.month > month).map((rolled) => rolled.readyToAssign)
  )
