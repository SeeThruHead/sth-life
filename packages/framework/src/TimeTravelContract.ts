import { Schema } from "effect"
import { Day } from "@sth-life/kernel/Day.ts"

export const path = "/time-travel"

export const TravelledNow = Schema.Struct({ now: Schema.DateTimeUtcFromString })
export type TravelledNow = typeof TravelledNow.Type

export const TravelTo = Schema.Struct({ to: Day })
export type TravelTo = typeof TravelTo.Type
