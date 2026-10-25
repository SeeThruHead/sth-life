import { describe, expect, it } from "vitest"
import { Month, addMonths } from "../../kernel/Month.ts"
import { Option } from "effect"
import { chosenIndex, monthChoices, signed, stepsAround } from "./months.ts"

const from = (start: string, count: number) =>
  Array.from({ length: count }, (_, at) => addMonths(Month.make(start), at))

describe("month strip", () => {
  it("a year labels every month, with the year on the first month and on January", () => {
    expect(monthChoices(from("2025-03", 12), 11).map((month) => [month.label, month.year, month.selected])).toEqual([
      ["Mar", "2025", false],
      ["Apr", "", false],
      ["May", "", false],
      ["Jun", "", false],
      ["Jul", "", false],
      ["Aug", "", false],
      ["Sep", "", false],
      ["Oct", "", false],
      ["Nov", "", false],
      ["Dec", "", false],
      ["Jan", "2026", false],
      ["Feb", "", true]
    ])
  })

  it("two years label every third month, with the year where it changes, and every month keeps its full name", () => {
    const choices = monthChoices(from("2024-03", 24), 7)
    expect(choices.map((month) => month.label).filter((label) => label !== "")).toEqual([
      "Mar",
      "Jun",
      "Sep",
      "Dec",
      "Mar",
      "Jun",
      "Sep",
      "Dec"
    ])
    expect(choices.map((month) => month.year).filter((year) => year !== "")).toEqual(["2024", "2025"])
    expect([choices[7]?.label, choices[7]?.name, choices[7]?.selected]).toEqual(["", "Oct 2024", true])
  })

  it("the latest month is chosen until one is picked, and a pick past the end reads the latest", () => {
    expect([chosenIndex(12, null), chosenIndex(12, 3), chosenIndex(12, 40)]).toEqual([11, 3, 11])
    expect([signed(500).text, signed(-500).negative, signed(0).text]).toEqual(["+$0.50", true, "$0.00"])
  })

  it("the step buttons go one month back or forward, and stop at either end", () => {
    expect(stepsAround(24, 5)).toEqual({ previous: Option.some(4), next: Option.some(6) })
    expect(stepsAround(24, 0)).toEqual({ previous: Option.none(), next: Option.some(1) })
    expect(stepsAround(24, 23)).toEqual({ previous: Option.some(22), next: Option.none() })
  })
})
