import { daysBetween } from "@sth-life/kernel/Day.ts"
import type { Amount, BankTransaction } from "./BankTransaction.ts"
import { sameMerchant } from "./Match.ts"
import type { LedgerEntry, Mistake, Outcome } from "./Match.ts"

const typoWindow = 2

const largestSmallChange = 200

const digitsOf = (amount: Amount): string => String(Math.abs(amount))

const differences = (one: string, other: string): ReadonlyArray<number> =>
  Array.from(one).flatMap((digit, index) => (digit === other[index] ? [] : [index]))

const swapped = (digits: string, at: number): string =>
  digits.slice(0, at) + digits.slice(at + 1, at + 2) + digits.slice(at, at + 1) + digits.slice(at + 2)

const isSwap = (one: string, other: string): boolean =>
  Array.from(one).some((_, index) => swapped(one, index) === other)

const sameLengthMistake = (one: string, other: string): Mistake | null => {
  if (differences(one, other).length === 1) return "one digit"

  return isSwap(one, other) ? "swapped digits" : null
}

const dropsOne = (longer: string, shorter: string): boolean =>
  Array.from(longer).some((_, index) => longer.slice(0, index) + longer.slice(index + 1) === shorter)

const lengthMistake = (one: string, other: string): Mistake | null => {
  if (one.length === other.length) return sameLengthMistake(one, other)

  if (Number(one) === Number(other) * 10 || Number(other) === Number(one) * 10) return "decimal point"

  if (Math.abs(one.length - other.length) !== 1) return null
  const [longer, shorter] = one.length > other.length ? [one, other] : [other, one]

  return dropsOne(longer, shorter) ? "dropped or extra digit" : null
}

export const mistakeBetween = (bank: Amount, ledger: Amount): Mistake | null => {
  if (bank < 0 !== ledger < 0) return null
  const typo = lengthMistake(digitsOf(bank), digitsOf(ledger))

  if (typo !== null) return typo

  return Math.abs(bank - ledger) <= largestSmallChange ? "small change" : null
}

const plausible = (bank: BankTransaction, entry: LedgerEntry): Mistake | null => {
  if (Math.abs(daysBetween(entry.date, bank.date)) > typoWindow) return null
  const mistake = mistakeBetween(bank.amount, entry.amount)

  if (mistake !== "small change") return mistake

  return sameMerchant(bank.description, entry.payee) ? mistake : null
}

type Candidate = { readonly entry: LedgerEntry; readonly mistake: Mistake }

const rank = (bank: BankTransaction, candidate: Candidate): number =>
  (candidate.mistake === "small change" ? 1_000_000 : 0) + Math.abs(bank.amount - candidate.entry.amount)

type Pairing = { readonly ledger: ReadonlyArray<LedgerEntry>; readonly outcomes: ReadonlyArray<Outcome> }

const candidatesFor = (bank: BankTransaction, ledger: ReadonlyArray<LedgerEntry>): ReadonlyArray<Candidate> =>
  ledger.flatMap((entry) => {
    const mistake = plausible(bank, entry)

    return mistake === null ? [] : [{ entry, mistake }]
  })

const pair = (pairing: Pairing, bank: BankTransaction): Pairing => {
  const best = candidatesFor(bank, pairing.ledger).toSorted((one, other) => rank(bank, one) - rank(bank, other))[0]

  if (best === undefined) return { ...pairing, outcomes: [...pairing.outcomes, { _tag: "BankOnly", bank }] }

  return {
    ledger: pairing.ledger.filter((entry) => entry !== best.entry),
    outcomes: [...pairing.outcomes, { _tag: "Question", bank, entry: best.entry, mistake: best.mistake }]
  }
}

const isQuestion = (outcome: Outcome): boolean => outcome._tag === "Question"

export const withQuestions = (outcomes: ReadonlyArray<Outcome>): ReadonlyArray<Outcome> => {
  const bank = outcomes.flatMap((outcome) => (outcome._tag === "BankOnly" ? [outcome.bank] : []))
  const ledger = outcomes.flatMap((outcome) => (outcome._tag === "LedgerOnly" ? [outcome.entry] : []))
  const settled = outcomes.filter((outcome) => outcome._tag !== "BankOnly" && outcome._tag !== "LedgerOnly")
  const paired = bank.reduce(pair, { ledger, outcomes: [] })

  return [
    ...settled,
    ...paired.outcomes.filter(isQuestion),
    ...paired.outcomes.filter((outcome) => !isQuestion(outcome)),
    ...paired.ledger.map((entry): Outcome => ({ _tag: "LedgerOnly", entry }))
  ]
}
