import { daysBetween } from "@sth-life/kernel/Day.ts"
import type { Day } from "@sth-life/kernel/Day.ts"
import { Amount } from "./BankTransaction.ts"
import type { BankTransaction } from "./BankTransaction.ts"

export type LedgerEntry = {
  readonly id: string
  readonly date: Day
  readonly payee: string
  readonly amount: Amount
}

export type Mistake = "one digit" | "swapped digits" | "decimal point" | "dropped or extra digit" | "small change"

export type Outcome =
  | { readonly _tag: "Matched"; readonly bank: BankTransaction; readonly entry: LedgerEntry }
  | { readonly _tag: "Split"; readonly bank: ReadonlyArray<BankTransaction>; readonly entry: LedgerEntry }
  | { readonly _tag: "CashWithFee"; readonly bank: BankTransaction; readonly entry: LedgerEntry; readonly fee: Amount }
  | {
      readonly _tag: "Question"
      readonly bank: BankTransaction
      readonly entry: LedgerEntry
      readonly mistake: Mistake
    }
  | { readonly _tag: "BankOnly"; readonly bank: BankTransaction }
  | { readonly _tag: "LedgerOnly"; readonly entry: LedgerEntry }

export const window = 4

const largestSplit = 3

const largestAtmFee = 1000

const cashStep = 2000

const tokensOf = (text: string): ReadonlyArray<string> =>
  text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 3)

export const sameMerchant = (bankText: string, payee: string): boolean =>
  tokensOf(bankText).some((token) => tokensOf(payee).some((other) => token.startsWith(other.slice(0, 4))))

const near = (bank: BankTransaction, entry: LedgerEntry): boolean =>
  Math.abs(daysBetween(entry.date, bank.date)) <= window

const distance = (bank: BankTransaction, entry: LedgerEntry): number =>
  Math.abs(daysBetween(entry.date, bank.date)) * 2 + (sameMerchant(bank.description, entry.payee) ? 0 : 1)

type Pool = {
  readonly bank: ReadonlyArray<BankTransaction>
  readonly ledger: ReadonlyArray<LedgerEntry>
  readonly outcomes: ReadonlyArray<Outcome>
}

const without = <A>(items: ReadonlyArray<A>, taken: ReadonlyArray<A>): ReadonlyArray<A> =>
  items.filter((item) => !taken.includes(item))

const closest = (bank: BankTransaction, entries: ReadonlyArray<LedgerEntry>): LedgerEntry | undefined =>
  entries.toSorted((one, other) => distance(bank, one) - distance(bank, other))[0]

const exact = (pool: Pool, bank: BankTransaction): Pool => {
  const entry = closest(
    bank,
    pool.ledger.filter((candidate) => candidate.amount === bank.amount && near(bank, candidate))
  )

  if (entry === undefined) return pool

  return {
    bank: without(pool.bank, [bank]),
    ledger: without(pool.ledger, [entry]),
    outcomes: [...pool.outcomes, { _tag: "Matched", bank, entry }]
  }
}

const groupsOf = <A>(items: ReadonlyArray<A>, size: number): ReadonlyArray<ReadonlyArray<A>> =>
  size === 0
    ? [[]]
    : items.flatMap((item, index) => groupsOf(items.slice(index + 1), size - 1).map((rest) => [item, ...rest]))

const total = (charges: ReadonlyArray<BankTransaction>): number =>
  charges.reduce((sum, charge) => sum + charge.amount, 0)

const splitFor = (entry: LedgerEntry, bank: ReadonlyArray<BankTransaction>): ReadonlyArray<BankTransaction> => {
  const nearby = bank.filter((charge) => near(charge, entry))
  const sizes = Array.from({ length: largestSplit - 1 }, (_, index) => index + 2)

  return sizes.flatMap((size) => groupsOf(nearby, size)).find((group) => total(group) === entry.amount) ?? []
}

const split = (pool: Pool, entry: LedgerEntry): Pool => {
  const charges = splitFor(entry, pool.bank)

  if (charges.length === 0) return pool

  return {
    bank: without(pool.bank, charges),
    ledger: without(pool.ledger, [entry]),
    outcomes: [...pool.outcomes, { _tag: "Split", bank: charges, entry }]
  }
}

const feeOf = (entry: LedgerEntry, bank: BankTransaction): number => bank.amount - entry.amount

const isCash = (entry: LedgerEntry): boolean => entry.amount < 0 && entry.amount % cashStep === 0

const withFee = (entry: LedgerEntry, bank: BankTransaction): boolean =>
  near(bank, entry) && feeOf(entry, bank) < 0 && feeOf(entry, bank) >= -largestAtmFee

const cash = (pool: Pool, entry: LedgerEntry): Pool => {
  const bank = isCash(entry) ? pool.bank.find((charge) => withFee(entry, charge)) : undefined

  if (bank === undefined) return pool

  return {
    bank: without(pool.bank, [bank]),
    ledger: without(pool.ledger, [entry]),
    outcomes: [...pool.outcomes, { _tag: "CashWithFee", bank, entry, fee: Amount.make(feeOf(entry, bank)) }]
  }
}

export const match = (
  bank: ReadonlyArray<BankTransaction>,
  ledger: ReadonlyArray<LedgerEntry>
): ReadonlyArray<Outcome> => {
  const exactly = bank.reduce(exact, { bank, ledger, outcomes: [] })
  const afterSplits = exactly.ledger.reduce(split, exactly)
  const done = afterSplits.ledger.reduce(cash, afterSplits)

  return [
    ...done.outcomes,
    ...done.bank.map((each): Outcome => ({ _tag: "BankOnly", bank: each })),
    ...done.ledger.map((entry): Outcome => ({ _tag: "LedgerOnly", entry }))
  ]
}
