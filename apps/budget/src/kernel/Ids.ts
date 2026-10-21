import { Schema } from "effect"

const Uuid7 = Schema.String.check(Schema.isUUID(7))

export const UserId = Uuid7.pipe(Schema.brand("UserId"))
export type UserId = typeof UserId.Type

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

export const DeviceId = Uuid7.pipe(Schema.brand("DeviceId"))
export type DeviceId = typeof DeviceId.Type

export const SessionId = Uuid7.pipe(Schema.brand("SessionId"))
export type SessionId = typeof SessionId.Type

export const ApiTokenId = Uuid7.pipe(Schema.brand("ApiTokenId"))
export type ApiTokenId = typeof ApiTokenId.Type
