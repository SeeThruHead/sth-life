import { Schema } from "effect"

export const BudgetToken = Schema.String.check(Schema.isNonEmpty({ message: "Paste your YNAB token" }))

export const BudgetTokenInput = Schema.Trim.pipe(Schema.decodeTo(BudgetToken))
