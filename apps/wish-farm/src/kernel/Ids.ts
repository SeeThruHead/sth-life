import { Schema } from "effect"
import { Uuid7 } from "@sth-life/kernel/Ids.ts"

export { UserId, DeviceId, SessionId, ApiTokenId, OutboxId } from "@sth-life/kernel/Ids.ts"

export const ExpenseId = Uuid7.pipe(Schema.brand("ExpenseId"))

export type ExpenseId = typeof ExpenseId.Type

export const WishId = Uuid7.pipe(Schema.brand("WishId"))

export type WishId = typeof WishId.Type

export const LumpSumId = Uuid7.pipe(Schema.brand("LumpSumId"))

export type LumpSumId = typeof LumpSumId.Type

export const IncomeId = Uuid7.pipe(Schema.brand("IncomeId"))

export type IncomeId = typeof IncomeId.Type
