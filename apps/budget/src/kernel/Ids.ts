import { Schema } from "effect"
import { Uuid7 } from "@sth-life/kernel/Ids.ts"

export { UserId, DeviceId, SessionId, ApiTokenId, OutboxId } from "@sth-life/kernel/Ids.ts"

export const BudgetId = Uuid7.pipe(Schema.brand("BudgetId"))

export type BudgetId = typeof BudgetId.Type

export const AccountId = Uuid7.pipe(Schema.brand("AccountId"))

export type AccountId = typeof AccountId.Type

export const CategoryGroupId = Uuid7.pipe(Schema.brand("CategoryGroupId"))

export type CategoryGroupId = typeof CategoryGroupId.Type

export const CategoryId = Uuid7.pipe(Schema.brand("CategoryId"))

export type CategoryId = typeof CategoryId.Type

export const PayeeId = Uuid7.pipe(Schema.brand("PayeeId"))

export type PayeeId = typeof PayeeId.Type

export const TransactionId = Uuid7.pipe(Schema.brand("TransactionId"))

export type TransactionId = typeof TransactionId.Type

export const ScheduledTransactionId = Uuid7.pipe(Schema.brand("ScheduledTransactionId"))

export type ScheduledTransactionId = typeof ScheduledTransactionId.Type
