import { Option, Schema } from "effect"
import { Milliunits, milliunits } from "../../kernel/Money.ts"
import { CategoryId } from "../../kernel/Ids.ts"
import { Month } from "../../kernel/Month.ts"
import { Budgeted } from "./Ledger.ts"

export { Budgeted }

const operators = ["+", "-", "*", "/"] as const

type Operator = (typeof operators)[number]

const isOperator = (text: string): text is Operator => operators.some((operator) => operator === text)

const number = /^\d*\.?\d*$/

const amountOf = (text: string): Option.Option<number> =>
  number.test(text) && /\d/.test(text) ? Option.some(Number(text)) : Option.none()

const apply = (operator: Operator, current: number, operand: number): Option.Option<number> => {
  switch (operator) {
    case "+":
      return Option.some(current + operand)
    case "-":
      return Option.some(current - operand)
    case "*":
      return Option.some(current * operand)
    case "/":
      return operand === 0 ? Option.none() : Option.some(current / operand)
  }
}

const relative = (operator: Operator, rest: string, current: Milliunits): Option.Option<Milliunits> =>
  amountOf(rest.trim()).pipe(
    Option.flatMap((operand) => apply(operator, current / 1000, operand)),
    Option.map((dollars) => milliunits(dollars * 1000))
  )

export const assignedFrom = (text: string, current: Milliunits): Option.Option<Milliunits> => {
  const trimmed = text.trim()

  if (trimmed === "") return Option.some(milliunits(0))
  const first = trimmed.slice(0, 1)

  if (isOperator(first)) return relative(first, trimmed.slice(1), current)

  return Option.map(amountOf(trimmed), (dollars) => milliunits(dollars * 1000))
}

const kept = (typed: string, character: string): boolean => {
  if (/\d/.test(character)) return true

  if (typed === "" && isOperator(character)) return true

  if (character === ".") return !typed.includes(".")

  return character === " " && isOperator(typed) && typed.length === 1
}

export const typedAmount = (raw: string): string =>
  raw.split("").reduce((typed, character) => (kept(typed, character) ? `${typed}${character}` : typed), "")

export const KeypadKey = Schema.Literals(["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "+", "-", "back"])

export type KeypadKey = typeof KeypadKey.Type

export const pressedKey = (text: string, key: KeypadKey): string =>
  key === "back" ? text.slice(0, -1) : typedAmount(`${text}${key}`)

export const MovedAmount = Milliunits.check(Schema.isGreaterThan(0, { message: "Move more than zero" }))

export type MovedAmount = typeof MovedAmount.Type

export class MoveToItself extends Schema.TaggedError<MoveToItself, { readonly brand: unique symbol }>()(
  "MoveToItself",
  {}
) {
  override get message() {
    return "Money moves between two different places"
  }
}

export const endKey = (end: Budgeted): string => (end._tag === "Category" ? end.categoryId : end._tag)

export const endOf = (key: string): Budgeted =>
  key === "ReadyToAssign" ? { _tag: "ReadyToAssign" } : { _tag: "Category", categoryId: CategoryId.make(key) }

export const sameEnd = (from: Budgeted, to: Budgeted): boolean => endKey(from) === endKey(to)

export type MoveEnds = { readonly from: Budgeted; readonly to: Budgeted }

export const moveEnds = (available: Milliunits, here: CategoryId, other: Budgeted): MoveEnds => {
  const category: Budgeted = { _tag: "Category", categoryId: here }

  return available < 0 ? { from: other, to: category } : { from: category, to: other }
}

export type Shortfall = { readonly categoryId: CategoryId; readonly short: Milliunits }

export type CoverMove = { readonly from: Budgeted; readonly to: Budgeted; readonly amount: Milliunits }

type Covering = { readonly left: number; readonly moves: ReadonlyArray<CoverMove> }

export const coverMoves = (
  shortfalls: ReadonlyArray<Shortfall>,
  from: Budgeted,
  has: Milliunits
): ReadonlyArray<CoverMove> =>
  shortfalls.reduce<Covering>(
    (covering, shortfall) => {
      const amount = Math.min(covering.left, shortfall.short)

      if (amount <= 0) return covering

      return {
        left: covering.left - amount,
        moves: [
          ...covering.moves,
          { from, to: { _tag: "Category", categoryId: shortfall.categoryId }, amount: milliunits(amount) }
        ]
      }
    },
    { left: Math.max(0, has), moves: [] }
  ).moves

export const shortTotal = (shortfalls: ReadonlyArray<Shortfall>): Milliunits =>
  milliunits(shortfalls.reduce((total, shortfall) => total + shortfall.short, 0))

export type LaterLine = {
  readonly month: Month
  readonly categoryId: CategoryId
  readonly assigned: Milliunits
  readonly available: Milliunits
}

export const Held = Schema.Struct({ month: Month, categoryId: CategoryId, has: Milliunits })

export type Held = typeof Held.Type

const lowestFrom = (lines: ReadonlyArray<LaterLine>, line: LaterLine): number =>
  Math.min(
    ...lines
      .filter((other) => other.categoryId === line.categoryId && other.month >= line.month)
      .map((other) => other.available)
  )

export const heldAhead = (lines: ReadonlyArray<LaterLine>): ReadonlyArray<Held> =>
  lines.flatMap((line) => {
    const has = Math.min(line.assigned, lowestFrom(lines, line))

    return has > 0 ? [{ month: line.month, categoryId: line.categoryId, has: milliunits(has) }] : []
  })
