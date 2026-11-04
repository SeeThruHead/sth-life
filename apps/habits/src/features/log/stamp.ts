import { DateTime, Effect } from "effect"
import { DeviceId, EntryId } from "@sth-life/habits-domain/Ids.ts"
import type { DeviceId as Device, EntryId as Entry } from "@sth-life/habits-domain/Ids.ts"
import { newId } from "@sth-life/kernel/NewId.ts"

export type Stamp = {
  readonly entryId?: Entry
  readonly occurredAt?: DateTime.Utc
  readonly deviceId?: Device
}

export const stampOf = Effect.fnUntraced(function* (input: Stamp) {
  return {
    entryId: input.entryId ?? (yield* newId(EntryId)),
    occurredAt: input.occurredAt ?? (yield* DateTime.now),
    deviceId: input.deviceId ?? (yield* newId(DeviceId))
  }
})
