import { Schema } from "effect"

export const Uuid7 = Schema.String.check(Schema.isUUID(7))

export const UserId = Uuid7.pipe(Schema.brand("UserId"))

export type UserId = typeof UserId.Type

export const DeviceId = Uuid7.pipe(Schema.brand("DeviceId"))

export type DeviceId = typeof DeviceId.Type

export const SessionId = Uuid7.pipe(Schema.brand("SessionId"))

export type SessionId = typeof SessionId.Type

export const ApiTokenId = Uuid7.pipe(Schema.brand("ApiTokenId"))

export type ApiTokenId = typeof ApiTokenId.Type

export const OutboxId = Uuid7.pipe(Schema.brand("OutboxId"))

export type OutboxId = typeof OutboxId.Type

export const EventId = Uuid7.pipe(Schema.brand("EventId"))

export type EventId = typeof EventId.Type

export const StoreId = Uuid7.pipe(Schema.brand("StoreId"))

export type StoreId = typeof StoreId.Type

export const ownStore = (userId: UserId): StoreId => StoreId.make(userId)
