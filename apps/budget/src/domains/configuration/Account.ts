import { Schema } from "effect"
import * as Private from "@sth-life/framework/Private.ts"
import { AccountId } from "../../kernel/Ids.ts"
import { Milliunits } from "../../kernel/Money.ts"

export const AccountName = Schema.String.check(
  Schema.isNonEmpty({ message: "Name the account" }),
  Schema.isMaxLength(50, { message: "Use 50 characters or fewer" })
).pipe(Schema.brand("AccountName"), Private.name)

export type AccountName = typeof AccountName.Type

export const AccountNameInput = Schema.Trim.pipe(Schema.decodeTo(AccountName))

export const AccountKind = Schema.Literals(["checking", "savings", "credit_card", "cash", "other"])

export type AccountKind = typeof AccountKind.Type

export const AccountType = Schema.Literals(["checking", "savings", "cash", "credit_card", "tracking"])

export type AccountType = typeof AccountType.Type

export const accountTypes: ReadonlyArray<readonly [AccountType, string]> = [
  ["checking", "Checking"],
  ["savings", "Savings"],
  ["cash", "Cash"],
  ["credit_card", "Credit card"],
  ["tracking", "Tracking"]
]

export const accountTypeFrom = (value: string): AccountType => (Schema.is(AccountType)(value) ? value : "checking")

export const openedAs = (type: AccountType): { readonly kind: AccountKind; readonly onBudget: boolean } =>
  type === "tracking" ? { kind: "other", onBudget: false } : { kind: type, onBudget: true }

export const Account = Schema.Struct({
  id: AccountId,
  name: AccountName,
  kind: AccountKind,
  onBudget: Schema.Boolean,
  closed: Schema.Boolean,
  note: Schema.String
})

export type Account = typeof Account.Type

export type AccountGroups = {
  readonly cash: ReadonlyArray<Account>
  readonly tracking: ReadonlyArray<Account>
  readonly closed: ReadonlyArray<Account>
}

export const groupAccounts = (accounts: ReadonlyArray<Account>): AccountGroups => ({
  cash: accounts.filter((account) => !account.closed && account.onBudget),
  tracking: accounts.filter((account) => !account.closed && !account.onBudget),
  closed: accounts.filter((account) => account.closed)
})

export class AccountNotFound extends Schema.TaggedError<AccountNotFound, { readonly brand: unique symbol }>()(
  "AccountNotFound",
  { accountId: AccountId }
) {
  override get message() {
    return "That account doesn't exist"
  }
}

export class AccountClosed extends Schema.TaggedError<AccountClosed, { readonly brand: unique symbol }>()(
  "AccountClosed",
  { accountId: AccountId }
) {
  override get message() {
    return "That account is closed; reopen it first"
  }
}

export class AccountNotEmpty extends Schema.TaggedError<AccountNotEmpty, { readonly brand: unique symbol }>()(
  "AccountNotEmpty",
  { accountId: AccountId, balance: Milliunits }
) {
  override get message() {
    return "That account still holds money; bring it to $0.00 before closing it"
  }
}
