import type { Day } from "@sth-life/kernel/Day.ts"
import type { Milliunits } from "../../kernel/Money.ts"

export type FundingState = "funded" | "underfunded" | "overspent" | "zero"

export type Standing = {
  readonly available: number
  readonly targetMet?: boolean
  readonly underfunded?: boolean
}

export const fundingState = (standing: Standing): FundingState => {
  if (standing.available < 0) return "overspent"

  if (standing.targetMet === true) return "funded"

  if (standing.underfunded === true) return "underfunded"

  return standing.available > 0 ? "funded" : "zero"
}

export type Status =
  | { readonly _tag: "Overspent"; readonly spent: Milliunits; readonly assigned: Milliunits }
  | { readonly _tag: "MoreNeeded"; readonly needed: number; readonly by: Day | null }
  | { readonly _tag: "FullySpent" }
  | { readonly _tag: "Spent"; readonly spent: Milliunits; readonly target: Milliunits }
  | { readonly _tag: "Funded" }
  | { readonly _tag: "Quiet" }

export type Category = {
  readonly assigned: Milliunits
  readonly spent: Milliunits
  readonly available: Milliunits
  readonly target: Milliunits | null
  readonly targetDate: Day | null
}

const isOverspent = (category: Category): boolean => category.available < 0 && category.spent > category.assigned

const withTarget = (category: Category, target: Milliunits): Status => {
  if (category.available < 0)
    return { _tag: "MoreNeeded", needed: Math.abs(category.available), by: category.targetDate }

  if (category.assigned < target)
    return { _tag: "MoreNeeded", needed: target - category.assigned, by: category.targetDate }

  if (category.spent >= target) return { _tag: "FullySpent" }

  return category.spent > 0 ? { _tag: "Spent", spent: category.spent, target } : { _tag: "Funded" }
}

export const statusOf = (category: Category): Status => {
  if (isOverspent(category)) return { _tag: "Overspent", spent: category.spent, assigned: category.assigned }

  return category.target === null ? { _tag: "Quiet" } : withTarget(category, category.target)
}

export type Progress = { readonly left: number; readonly spent: number; readonly over: number }

export type Bar = { readonly assigned: number; readonly spent: number; readonly target: number | null }

export const progressOf = (bar: Bar): Progress => {
  const scale = Math.max(bar.target ?? 0, bar.assigned, bar.spent)

  if (scale <= 0) return { left: 0, spent: 0, over: 0 }

  return {
    left: Math.max(0, bar.assigned - bar.spent) / scale,
    spent: Math.max(0, Math.min(bar.spent, bar.assigned)) / scale,
    over: Math.max(0, bar.spent - Math.max(0, bar.assigned)) / scale
  }
}
