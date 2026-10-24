import { describe, expect, it } from "vitest"
import { Day } from "@sth-life/kernel/Day.ts"
import { ExpenseId, WishId } from "../../../kernel/Ids.ts"
import { dollars } from "../../../kernel/Money.ts"
import { Priority, WishName } from "../../../domains/plan/Wish.ts"
import * as Sample from "../../sample/sample.ts"
import { milestones, propsFrom } from "./props.ts"

const forecast = Sample.forecastFor()

describe("plan page", () => {
  it("shows Shane's plan as milestones in date order, with paid-off debts and money landing", () => {
    const shown = milestones(Sample.plan, forecast)
    const titles = shown.map((milestone) => milestone.title)

    expect(shown.map((milestone) => milestone.day)).toEqual(shown.map((milestone) => milestone.day).toSorted())
    expect(titles.slice(0, 2)).toEqual(["Tablet", "Meta Sunglasses Gen 2"])
    expect(shown.find((milestone) => milestone.title === "Pay off the loan")).toMatchObject({
      kind: "payoff",
      detail: "Car payments stop"
    })
    expect(shown.find((milestone) => milestone.title === "Tax refund")).toMatchObject({
      kind: "windfall",
      day: "2027-03-15",
      detail: "$8,432"
    })
    expect(shown.find((milestone) => milestone.title === "Tablet")?.detail).toBe("$1,700")
  })

  it("a debt that runs out on its own says its payments stop, and a deadline that can't be met is flagged", () => {
    const quick = {
      ...Sample.plan,
      wishes: [
        {
          id: WishId.make("01900000-0000-7000-8000-a00000000099"),
          name: WishName.make("Yacht"),
          cost: { _tag: "Fixed" as const, amount: dollars(9_000_000) },
          priority: Priority.make(1),
          after: [],
          deadline: Day.make("2027-01-31")
        }
      ]
    }
    const shown = milestones(quick, Sample.forecastFor(quick, Day.make("2031-10-23")))

    expect(shown.find((milestone) => milestone.kind === "stops")).toMatchObject({
      title: "Car is paid down",
      day: "2028-12-22"
    })
    expect(shown.find((milestone) => milestone.kind === "missed")).toMatchObject({ title: "Yacht", day: "2027-01-31" })
  })

  it("a payoff for a debt that was since removed still reads sensibly", () => {
    const orphan = {
      ...Sample.plan,
      wishes: [
        {
          id: WishId.make("01900000-0000-7000-8000-a00000000098"),
          name: WishName.make("Clear it"),
          cost: { _tag: "PaysOff" as const, expenseId: ExpenseId.make("01900000-0000-7000-8000-e00000000099") },
          priority: Priority.make(1),
          after: []
        }
      ]
    }

    expect(milestones(orphan, Sample.forecastFor(orphan))[0]).toMatchObject({
      title: "Clear it",
      detail: "The debt payments stop"
    })
  })

  it("a new account has not started, and wishes that never fit are listed as waiting", () => {
    const fresh = propsFrom(Sample.emptyPlan, Sample.forecastFor(Sample.emptyPlan), "soft")
    const full = propsFrom(Sample.plan, Sample.forecastFor(Sample.plan, Day.make("2026-11-30")), "calm")

    expect(fresh.started).toBe(false)
    expect(fresh.milestones).toEqual([])
    expect(full.started).toBe(true)
    expect(full.look).toBe("calm")
    expect(full.today).toBe("2026-10-23")
    expect(full.waiting).toContain("New laptop")
    expect(
      propsFrom(
        { ...Sample.emptyPlan, wishes: Sample.plan.wishes.slice(0, 1) },
        Sample.forecastFor(Sample.emptyPlan),
        "soft"
      ).started
    ).toBe(true)
    expect(
      propsFrom(
        { ...Sample.emptyPlan, expenses: Sample.plan.expenses.slice(0, 1) },
        Sample.forecastFor(Sample.emptyPlan),
        "soft"
      ).started
    ).toBe(true)
  })
})
