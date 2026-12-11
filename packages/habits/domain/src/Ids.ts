import { Schema } from "effect"
import { Uuid7 } from "@sth-life/kernel/Ids.ts"

export { UserId, DeviceId, SessionId, ApiTokenId, OutboxId } from "@sth-life/kernel/Ids.ts"

export const CategoryId = Uuid7.pipe(Schema.brand("CategoryId"))

export type CategoryId = typeof CategoryId.Type

export const HabitId = Uuid7.pipe(Schema.brand("HabitId"))

export type HabitId = typeof HabitId.Type

export const EntryId = Uuid7.pipe(Schema.brand("EntryId"))

export type EntryId = typeof EntryId.Type

export const AuditId = Uuid7.pipe(Schema.brand("AuditId"))

export type AuditId = typeof AuditId.Type

export const GroupId = Uuid7.pipe(Schema.brand("GroupId"))

export type GroupId = typeof GroupId.Type

export const BoardId = Uuid7.pipe(Schema.brand("BoardId"))

export type BoardId = typeof BoardId.Type

export const PushDeviceId = Uuid7.pipe(Schema.brand("PushDeviceId"))

export type PushDeviceId = typeof PushDeviceId.Type
