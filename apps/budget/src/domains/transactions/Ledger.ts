import { Option, Result, Schema } from "effect"
import { Day } from "@sth-life/kernel/Day.ts"
import { AccountId, CategoryId, PayeeId, TransactionId } from "../../kernel/Ids.ts"
import { Milliunits, milliunits } from "../../kernel/Money.ts"
import { Month, monthOf, monthsBetween } from "../../kernel/Month.ts"
import { rollFrom } from "./Rollup.ts"
import type { CardLink, CategoryEntry, MonthEntry, MonthRollup, OnCard } from "./Rollup.ts"
import { Cleared, Flag, Memo } from "./Transaction.ts"
import type { SplitShare } from "./Transaction.ts"

export const Budgeted = Schema.Union([
  Schema.TaggedStruct("Category", { categoryId: CategoryId }),
  Schema.TaggedStruct("ReadyToAssign", {})
])

export type Budgeted = typeof Budgeted.Type

export const SplitLine = Schema.Struct({ to: Budgeted, amount: Milliunits, memo: Memo })

export type SplitLine = typeof SplitLine.Type

export const Placement = Schema.Union([
  Schema.TaggedStruct("Category", { categoryId: CategoryId }),
  Schema.TaggedStruct("ReadyToAssign", {}),
  Schema.TaggedStruct("None", {}),
  Schema.TaggedStruct("Split", { lines: Schema.Array(SplitLine) })
])

export type Placement = typeof Placement.Type

export type Line = {
  readonly month: Month
  readonly categoryId: CategoryId | null
  readonly amount: Milliunits
  readonly card?: AccountId
}

export type Assigned = { readonly month: Month; readonly categoryId: CategoryId; readonly amount: Milliunits }

const targetOf = (to: Budgeted): CategoryId | null => (to._tag === "Category" ? to.categoryId : null)

const placed = (date: Day, amount: Milliunits, placement: Placement): ReadonlyArray<Line> => {
  const month = monthOf(date)

  switch (placement._tag) {
    case "Category":
      return [{ month, categoryId: placement.categoryId, amount }]
    case "ReadyToAssign":
      return [{ month, categoryId: null, amount }]
    case "None":
      return []
    case "Split":
      return placement.lines.map((line) => ({ month, categoryId: targetOf(line.to), amount: line.amount }))
  }
}

export const linesOf = (date: Day, amount: Milliunits, placement: Placement, card?: AccountId): ReadonlyArray<Line> =>
  card === undefined
    ? placed(date, amount, placement)
    : placed(date, amount, placement).map((line) => ({ ...line, card }))

export const negated = (lines: ReadonlyArray<Line>): ReadonlyArray<Line> =>
  lines.map((line) => ({ ...line, amount: milliunits(0 - line.amount) }))

const sumOf = (amounts: ReadonlyArray<number>): Milliunits =>
  milliunits(amounts.reduce((total, amount) => total + amount, 0))

const categoriesIn = (
  month: Month,
  lines: ReadonlyArray<Line>,
  assigned: ReadonlyArray<Assigned>
): ReadonlyArray<CategoryEntry> => {
  const spent = lines.filter((line) => line.month === month)
  const given = assigned.filter((entry) => entry.month === month)

  const ids = [
    ...new Set([
      ...given.map((entry) => entry.categoryId),
      ...spent.flatMap((line) => (line.categoryId === null ? [] : [line.categoryId]))
    ])
  ]

  return ids.map((categoryId) => {
    const own = spent.filter((line) => line.categoryId === categoryId)
    const onCards = cardsOf(own)

    return {
      categoryId,
      assigned: sumOf(given.filter((entry) => entry.categoryId === categoryId).map((entry) => entry.amount)),
      activity: sumOf(own.map((line) => line.amount)),
      ...(onCards.length === 0 ? {} : { onCards })
    }
  })
}

const cardsOf = (lines: ReadonlyArray<Line>): ReadonlyArray<OnCard> =>
  [...new Set(lines.flatMap((line) => (line.card === undefined ? [] : [line.card])))].map((card) => ({
    card,
    amount: sumOf(lines.filter((line) => line.card === card).map((line) => line.amount))
  }))

export const monthEntries = (
  lines: ReadonlyArray<Line>,
  assigned: ReadonlyArray<Assigned>,
  from: Month,
  through: Month,
  cards: ReadonlyArray<CardLink> = []
): ReadonlyArray<MonthEntry> =>
  monthsBetween(from, through).map((month) => ({
    month,
    inflows: sumOf(lines.filter((line) => line.month === month && line.categoryId === null).map((line) => line.amount)),
    categories: categoriesIn(month, lines, assigned),
    ...(cards.length === 0 ? {} : { cards })
  }))

export type Recalculation = {
  readonly from: Month
  readonly seed: MonthRollup | undefined
  readonly stored: ReadonlyArray<Line>
  readonly removed: ReadonlyArray<Line>
  readonly added: ReadonlyArray<Line>
  readonly assigned: ReadonlyArray<Assigned>
  readonly lastStored: Month | undefined
  readonly cards?: ReadonlyArray<CardLink>
}

const latest = (months: ReadonlyArray<Month>): Month => months.reduce((last, month) => (month > last ? month : last))

export const recalculated = (change: Recalculation): ReadonlyArray<MonthRollup> => {
  const lines = [...change.stored, ...negated(change.removed), ...change.added]

  const through = latest([
    change.from,
    ...(change.lastStored === undefined ? [] : [change.lastStored]),
    ...lines.map((line) => line.month),
    ...change.assigned.map((entry) => entry.month)
  ])

  return rollFrom(change.seed, monthEntries(lines, change.assigned, change.from, through, change.cards))
}

export const ExternalId = Schema.String.check(Schema.isNonEmpty(), Schema.isMaxLength(200)).pipe(
  Schema.brand("ExternalId")
)

export type ExternalId = typeof ExternalId.Type

export const Recorded = Schema.Struct({
  id: TransactionId,
  accountId: AccountId,
  date: Day,
  payeeId: Schema.NullOr(PayeeId),
  amount: Milliunits,
  memo: Memo,
  flag: Flag,
  cleared: Cleared,
  approved: Schema.Boolean,
  externalId: Schema.NullOr(ExternalId),
  placement: Placement
})

export type Recorded = typeof Recorded.Type

const redirectedTo = (to: Budgeted, redirect: (categoryId: CategoryId) => CategoryId): Budgeted =>
  to._tag === "Category" ? { _tag: "Category", categoryId: redirect(to.categoryId) } : to

export const redirected = (placement: Placement, redirect: (categoryId: CategoryId) => CategoryId): Placement => {
  switch (placement._tag) {
    case "Category":
      return { _tag: "Category", categoryId: redirect(placement.categoryId) }
    case "Split":
      return { _tag: "Split", lines: placement.lines.map((line) => ({ ...line, to: redirectedTo(line.to, redirect) })) }
    default:
      return placement
  }
}

export type AccountLine = {
  readonly accountId: AccountId
  readonly month: Month
  readonly amount: Milliunits
  readonly cleared: boolean
}

export type Balance = { readonly cleared: Milliunits; readonly working: Milliunits }

export const CategoryActivity = Schema.Struct({ month: Month, key: CategoryId, amount: Milliunits })

export type CategoryActivity = typeof CategoryActivity.Type

export const AccountMonth = Schema.Struct({
  accountId: AccountId,
  month: Month,
  cleared: Milliunits,
  working: Milliunits
})

export type AccountMonth = typeof AccountMonth.Type

export type AccountRecalculation = {
  readonly from: Month
  readonly seeds: ReadonlyArray<AccountMonth>
  readonly stored: ReadonlyArray<AccountLine>
  readonly removed: ReadonlyArray<AccountLine>
  readonly added: ReadonlyArray<AccountLine>
  readonly lastStored: Month | undefined
}

const without = (lines: ReadonlyArray<AccountLine>): ReadonlyArray<AccountLine> =>
  lines.map((line) => ({ ...line, amount: milliunits(0 - line.amount) }))

const changeIn = (lines: ReadonlyArray<AccountLine>, accountId: AccountId, month: Month): Balance => {
  const own = lines.filter((line) => line.accountId === accountId && line.month === month)

  return {
    cleared: sumOf(own.filter((line) => line.cleared).map((line) => line.amount)),
    working: sumOf(own.map((line) => line.amount))
  }
}

export const accountsRecalculated = (change: AccountRecalculation): ReadonlyArray<AccountMonth> => {
  const lines = [...change.stored, ...without(change.removed), ...change.added]
  const accounts = [...new Set([...change.seeds.map((seed) => seed.accountId), ...lines.map((line) => line.accountId)])]

  const through = latest([
    change.from,
    ...(change.lastStored === undefined ? [] : [change.lastStored]),
    ...lines.map((line) => line.month)
  ])

  return accounts.flatMap((accountId) => {
    const seed = change.seeds.find((entry) => entry.accountId === accountId)
    const start: Balance = { cleared: seed?.cleared ?? milliunits(0), working: seed?.working ?? milliunits(0) }

    return monthsBetween(change.from, through).reduce<ReadonlyArray<AccountMonth>>((done, month) => {
      const before = done.at(-1) ?? start
      const moved = changeIn(lines, accountId, month)

      return [
        ...done,
        {
          accountId,
          month,
          cleared: milliunits(before.cleared + moved.cleared),
          working: milliunits(before.working + moved.working)
        }
      ]
    }, [])
  })
}

export const categoriesOf = (placement: Placement): ReadonlyArray<CategoryId> => {
  switch (placement._tag) {
    case "Category":
      return [placement.categoryId]
    case "Split":
      return placement.lines.flatMap((line) => (line.to._tag === "Category" ? [line.to.categoryId] : []))
    default:
      return []
  }
}

export const splitTotal = (placement: Placement, amount: Milliunits): Milliunits =>
  placement._tag === "Split" ? sumOf(placement.lines.map((line) => line.amount)) : amount

export class SplitUnbalanced extends Schema.TaggedError<SplitUnbalanced, { readonly brand: unique symbol }>()(
  "SplitUnbalanced",
  { amount: Milliunits, total: Milliunits }
) {
  override get message() {
    return "The split lines must add up to the transaction's amount"
  }
}

export const unbalanced = (placement: Placement, amount: Milliunits): Option.Option<SplitUnbalanced> => {
  const total = splitTotal(placement, amount)

  return total === amount ? Option.none() : Option.some(new SplitUnbalanced({ amount, total }))
}

export type DraftSplitLine = { readonly to: Budgeted | null; readonly amount: Milliunits; readonly memo: Memo }

export const splitLeft = (lines: ReadonlyArray<DraftSplitLine>, amount: Milliunits): Milliunits =>
  milliunits(amount - sumOf(lines.map((line) => line.amount)))

export const splitProblem = (lines: ReadonlyArray<DraftSplitLine>, amount: Milliunits): Option.Option<string> => {
  if (lines.some((line) => line.to === null)) return Option.some("Choose a category for every split line")

  return splitLeft(lines, amount) === 0
    ? Option.none()
    : Option.some(new SplitUnbalanced({ amount, total: sumOf(lines.map((line) => line.amount)) }).message)
}

export const splitLinesOf = (lines: ReadonlyArray<DraftSplitLine>): ReadonlyArray<SplitLine> =>
  lines.flatMap((line) => (line.to === null ? [] : [{ to: line.to, amount: line.amount, memo: line.memo }]))

export const shareOf = (line: SplitLine): SplitShare => ({
  categoryId: line.to._tag === "Category" ? line.to.categoryId : null,
  memo: line.memo,
  amount: line.amount
})

export const splitLineOf = (share: SplitShare): SplitLine => ({
  to: share.categoryId === null ? { _tag: "ReadyToAssign" } : { _tag: "Category", categoryId: share.categoryId },
  amount: share.amount,
  memo: share.memo
})

export class TrackedNotBudgeted extends Schema.TaggedError<TrackedNotBudgeted, { readonly brand: unique symbol }>()(
  "TrackedNotBudgeted",
  { accountId: AccountId }
) {
  override get message() {
    return "This account is only tracked, so its transactions can't go to a category or Ready to Assign"
  }
}

export const offBudget = (
  accountId: AccountId,
  onBudget: boolean,
  placement: Placement
): Option.Option<TrackedNotBudgeted> =>
  onBudget || placement._tag === "None" ? Option.none() : Option.some(new TrackedNotBudgeted({ accountId }))

export type Edit = {
  readonly date?: Day
  readonly payeeId?: PayeeId | null
  readonly amount?: Milliunits
  readonly memo?: Memo
  readonly placement?: Placement
}

export const edited = (transaction: Recorded, edit: Edit): Recorded => ({ ...transaction, ...edit })

export class TransferToItself extends Schema.TaggedError<TransferToItself, { readonly brand: unique symbol }>()(
  "TransferToItself",
  {}
) {
  override get message() {
    return "A transfer goes between two different accounts"
  }
}

export class TransferWithinBudget extends Schema.TaggedError<TransferWithinBudget, { readonly brand: unique symbol }>()(
  "TransferWithinBudget",
  {}
) {
  override get message() {
    return "Money moving between two accounts on the same side of the budget takes no category"
  }
}

export type TransferEnd = {
  readonly accountId: AccountId
  readonly onBudget: boolean
  readonly payment?: CategoryId
}

export type TransferPlacements = { readonly out: Placement; readonly in: Placement }

const none: Placement = { _tag: "None" }

const paymentTo = (end: TransferEnd): Placement =>
  end.payment === undefined ? none : { _tag: "Category", categoryId: end.payment }

const cardPayment = (from: TransferEnd, to: TransferEnd): TransferPlacements => {
  if (from.payment !== undefined && to.payment !== undefined) return { out: none, in: none }

  return { out: paymentTo(to), in: paymentTo(from) }
}

const sameSide = (
  from: TransferEnd,
  to: TransferEnd,
  placement: Placement | null
): Result.Result<TransferPlacements, TransferWithinBudget> =>
  placement === null ? Result.succeed(cardPayment(from, to)) : Result.fail(new TransferWithinBudget())

export const transferPlacements = (
  from: TransferEnd,
  to: TransferEnd,
  placement: Placement | null
): Result.Result<TransferPlacements, TransferToItself | TransferWithinBudget> => {
  if (from.accountId === to.accountId) return Result.fail(new TransferToItself())

  if (from.onBudget === to.onBudget) return sameSide(from, to, placement)
  const budgeted = placement ?? none

  return Result.succeed(from.onBudget ? { out: budgeted, in: none } : { out: none, in: budgeted })
}

export type TransferDirection = { readonly from: AccountId; readonly to: AccountId; readonly amount: Milliunits }

export const transferDirection = (here: AccountId, other: AccountId, signed: Milliunits): TransferDirection =>
  signed < 0 ? { from: here, to: other, amount: milliunits(0 - signed) } : { from: other, to: here, amount: signed }

export const transferPlacementFor = (
  from: TransferEnd,
  to: TransferEnd,
  categoryId: CategoryId | null
): Placement | null => (from.onBudget === to.onBudget || categoryId === null ? null : { _tag: "Category", categoryId })

export const TransferAmount = Milliunits.check(Schema.isGreaterThan(0, { message: "Transfer more than zero" }))

export type TransferAmount = typeof TransferAmount.Type

export class TransferSideChanged extends Schema.TaggedError<TransferSideChanged, { readonly brand: unique symbol }>()(
  "TransferSideChanged",
  {}
) {
  override get message() {
    return "A transfer keeps its direction and can't be zero; delete it and record a new transfer instead"
  }
}

export const transferEditRefused = (
  current: Recorded,
  next: Recorded,
  partnerOnBudget: boolean,
  onBudget: boolean
): Option.Option<TransferSideChanged | TransferWithinBudget> => {
  if (Math.sign(next.amount) !== Math.sign(current.amount)) return Option.some(new TransferSideChanged())

  if (onBudget !== partnerOnBudget) return Option.none()

  if (next.placement._tag === "None") return Option.none()

  return keepsPlacement(current.placement, next.placement) ? Option.none() : Option.some(new TransferWithinBudget())
}

const keepsPlacement = (current: Placement, next: Placement): boolean =>
  current._tag === "Category" && next._tag === "Category" && current.categoryId === next.categoryId
