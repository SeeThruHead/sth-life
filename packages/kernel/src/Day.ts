import { DateTime, Duration, Option, Schema } from "effect"

const onCalendar = (text: string): boolean =>
  Option.exists(DateTime.make(`${text}T00:00:00Z`), (instant) => DateTime.formatIsoDate(instant) === text)

export const Day = Schema.String.check(
  Schema.isPattern(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, { message: "Use a real date" }),
  Schema.makeFilter((text: string) => onCalendar(text) || "Use a real date")
).pipe(Schema.brand("Day"))

export type Day = typeof Day.Type

export const DayCutoffHour = Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 6 })).pipe(
  Schema.brand("DayCutoffHour")
)

export type DayCutoffHour = typeof DayCutoffHour.Type

export const TimeZoneName = Schema.String.check(
  Schema.makeFilter((zone: string) => Option.isSome(DateTime.zoneMakeNamed(zone)) || "unknown IANA time zone")
).pipe(Schema.brand("TimeZoneName"))

export type TimeZoneName = typeof TimeZoneName.Type

export type DayClock = {
  readonly timeZone: DateTime.TimeZone
  readonly cutoffHour: DayCutoffHour
}

export const dayOf = (instant: DateTime.DateTime, clock: DayClock): Day =>
  Day.make(
    instant.pipe(
      DateTime.subtract({ hours: clock.cutoffHour }),
      DateTime.setZone(clock.timeZone),
      DateTime.formatIsoDate
    )
  )

export const isAfter = (day: Day, other: Day): boolean => day > other

const midnight = (day: Day): DateTime.Utc => DateTime.makeUnsafe(`${day}T00:00:00Z`)

export const addDays = (day: Day, days: number): Day =>
  Day.make(midnight(day).pipe(DateTime.add({ days }), DateTime.formatIsoDate))

export const daysBetween = (from: Day, to: Day): number =>
  Math.round(Duration.toMillis(DateTime.distance(midnight(from), midnight(to))) / 86_400_000)

export const weekStart = (day: Day): Day => addDays(day, -DateTime.getPartUtc(midnight(day), "weekDay"))

export const startOfNextMonth = (day: Day): Day =>
  Day.make(midnight(day).pipe(DateTime.startOf("month"), DateTime.add({ months: 1 }), DateTime.formatIsoDate))

const longFormat = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "long",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC"
})

export const longDay = (day: Day): string => longFormat.format(DateTime.toDateUtc(midnight(day)))

export const earliest = (first: Day, others: ReadonlyArray<Day>): Day =>
  others.reduce((soonest, day) => (day < soonest ? day : soonest), first)
