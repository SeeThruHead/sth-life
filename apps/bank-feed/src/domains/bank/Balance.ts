import { Amount } from "./BankTransaction.ts"
import type { Outcome } from "./Match.ts"

export type Explanation = {
  readonly difference: Amount
  readonly missing: Amount
  readonly extra: Amount
  readonly typos: Amount
  readonly fees: Amount
  readonly unexplained: Amount
  readonly reconcilable: boolean
}

const sum = (amounts: ReadonlyArray<number>): Amount => Amount.make(amounts.reduce((total, each) => total + each, 0))

const open = (outcome: Outcome): boolean =>
  outcome._tag === "BankOnly" || outcome._tag === "LedgerOnly" || outcome._tag === "Question"

export const explain = (
  outcomes: ReadonlyArray<Outcome>,
  balances: { readonly bank: Amount; readonly ledger: Amount }
): Explanation => {
  const missing = sum(outcomes.flatMap((outcome) => (outcome._tag === "BankOnly" ? [outcome.bank.amount] : [])))
  const extra = sum(outcomes.flatMap((outcome) => (outcome._tag === "LedgerOnly" ? [outcome.entry.amount] : [])))

  const typos = sum(
    outcomes.flatMap((outcome) => (outcome._tag === "Question" ? [outcome.bank.amount - outcome.entry.amount] : []))
  )

  const fees = sum(outcomes.flatMap((outcome) => (outcome._tag === "CashWithFee" ? [outcome.fee] : [])))
  const difference = Amount.make(balances.bank - balances.ledger)
  const unexplained = Amount.make(difference - (missing - extra + typos + fees))

  return {
    difference,
    missing,
    extra,
    typos,
    fees,
    unexplained,
    reconcilable: difference === 0 && !outcomes.some(open)
  }
}
