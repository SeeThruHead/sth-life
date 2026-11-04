import type { Slot } from "@sth-life/habits-domain/catalogue/Habit.ts"

export const slotLabels: { readonly [slot in Slot]: string } = {
  morning: "Morning",
  afternoon: "Afternoon",
  evening: "Evening",
  anytime: "Any time"
}

export const counted = (count: number, one: string, many = `${one}s`): string => `${count} ${count === 1 ? one : many}`
