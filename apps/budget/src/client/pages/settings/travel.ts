import { Day, addDays } from "@sth-life/kernel/Day.ts"
import { addMonths, monthOf } from "../../../kernel/Month.ts"

export type TravelChoice = { readonly label: string; readonly to: Day }

const firstOfNextMonth = (today: Day): Day => Day.make(`${addMonths(monthOf(today), 1)}-01`)

export const travelChoices = (today: Day): ReadonlyArray<TravelChoice> => {
  const nextMonth = firstOfNextMonth(today)
  const monthEnd = addDays(nextMonth, -1)

  return [
    { label: "A day", to: addDays(today, 1) },
    { label: "A week", to: addDays(today, 7) },
    ...(monthEnd === today ? [] : [{ label: "End of the month", to: monthEnd }]),
    { label: "Next month", to: nextMonth }
  ]
}
