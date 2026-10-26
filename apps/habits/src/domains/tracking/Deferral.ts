import { Schema } from "effect"
import { Day } from "@sth-life/kernel/Day.ts"
import { DeviceId, EntryId, HabitId } from "../../kernel/Ids.ts"

export const Deferral = Schema.Struct({
  id: EntryId,
  habitId: HabitId,
  forDay: Day,
  occurredAt: Schema.DateTimeUtcFromString,
  deviceId: DeviceId,
  withdraws: Schema.NullOr(EntryId)
})

export type Deferral = typeof Deferral.Type

export const DeferredDay = Schema.Struct({ habitId: HabitId, day: Day })

export type DeferredDay = typeof DeferredDay.Type

export const DeferBlock = Schema.Literals(["Avoided", "AlreadyDeferred", "Done", "NotDue", "NoDayLeft"])

export type DeferBlock = typeof DeferBlock.Type

const blockMessages: { readonly [block in DeferBlock]: string } = {
  Avoided: "A habit you're avoiding can't be put off",
  AlreadyDeferred: "It's already put off today",
  Done: "It's already done today",
  NotDue: "It isn't due today, so there's nothing to put off",
  NoDayLeft: "There's no other day left this week to move it to"
}

export class CantDefer extends Schema.TaggedError<CantDefer, { readonly brand: unique symbol }>()("CantDefer", {
  habitId: HabitId,
  forDay: Day,
  reason: DeferBlock
}) {
  override get message() {
    return blockMessages[this.reason]
  }
}

export class NothingDeferred extends Schema.TaggedError<NothingDeferred, { readonly brand: unique symbol }>()(
  "NothingDeferred",
  { habitId: HabitId, forDay: Day }
) {
  override get message() {
    return "That habit wasn't put off that day"
  }
}
