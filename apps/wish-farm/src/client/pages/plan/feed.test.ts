import { describe, expect, it } from "vitest"
import { Day } from "@sth-life/kernel/Day.ts"
import { IncomeId, WishId } from "../../../kernel/Ids.ts"
import { DayOfMonth, IncomeName } from "../../../domains/plan/Income.ts"
import { dollars } from "../../../kernel/Money.ts"
import { Priority, WishName } from "../../../domains/plan/Wish.ts"
import * as Sample from "../../sample/sample.ts"
import { feedOf, freedText, onDay, progressOf, titleOf } from "./feed.ts"

const day = Day.make
const feed = feedOf(Sample.plan, Sample.forecastFor())

const house = {
  id: WishId.make("01900000-0000-7000-8000-a00000000097"),
  name: WishName.make("A house, cash"),
  cost: { _tag: "Fixed" as const, amount: dollars(900000) },
  priority: Priority.make(97),
  after: [],
  kind: "saving" as const
}

const stillWaiting = (plan: typeof Sample.plan) => ({ ...plan, wishes: [...plan.wishes, house] })

const openFeed = feedOf(stillWaiting(Sample.plan), Sample.forecastFor(stillWaiting(Sample.plan)))

describe("the Wish Farm timeline", () => {
  it("money already on hand goes to wishes today, without a payday", () => {
    expect(feed[0]).toEqual({
      _tag: "Saved",
      day: day("2026-10-23"),
      shares: [
        { label: "Savings 2026", amount: dollars(2000), balance: dollars(2000), cost: dollars(11000), full: false }
      ]
    })
  })

  it("a payday shows the pay, the expenses until the next payday, and one line per wish with its balance after", () => {
    expect(onDay(feed, day("2026-10-30"))).toEqual([
      {
        _tag: "Payday",
        day: day("2026-10-30"),
        earned: [{ label: "Pay", amount: dollars(7312.73), once: false }],
        expenses: dollars(4741),
        shares: [
          {
            label: "Savings 2026",
            amount: dollars(2108.69),
            balance: dollars(4108.69),
            cost: dollars(11000),
            full: false
          },
          { label: "Tablet", amount: dollars(463.04), balance: dollars(463.04), cost: dollars(1700), full: false }
        ]
      }
    ])
  })

  it("a wish that fills up says so, and a payoff's cost is its debt's balance", () => {
    const shares = feed.flatMap((entry) => ("shares" in entry ? entry.shares : []))

    expect(shares.find((share) => share.label === "Tablet" && share.full)).toMatchObject({
      balance: dollars(1700),
      cost: dollars(1700)
    })
    expect(shares.find((share) => share.label === "Pay off the trip")?.cost).toBe(dollars(10000))
  })

  it("an expense that ends, paid down, paid off or on its last day, says what it frees up and how often", () => {
    expect(openFeed.filter((entry) => entry._tag === "Ends")).toEqual([
      { _tag: "Ends", day: day("2027-02-14"), label: "Consumer proposal", freed: dollars(245), every: "a month" },
      { _tag: "Ends", day: day("2027-03-14"), label: "Car", freed: dollars(229), every: "every two weeks" },
      { _tag: "Ends", day: day("2027-07-15"), label: "Gym", freed: dollars(329), every: "a month" }
    ])
  })

  it("a lump sum lands without starting a new pay period, and a payday's expenses run to the next pay", () => {
    const refund = feed.find((entry) => entry._tag === "Payday" && entry.earned.some((each) => each.once))

    expect(refund).toMatchObject({ day: day("2027-03-15"), expenses: null })
    expect(onDay(feed, day("2027-03-14"))[0]).toMatchObject({ _tag: "Payday", expenses: dollars(329) })
  })

  it("a deadline that won't be met is on its day, after anything else that day", () => {
    const rushed = {
      ...Sample.plan,
      wishes: [
        ...Sample.plan.wishes,
        {
          id: WishId.make("01900000-0000-7000-8000-a00000000099"),
          name: WishName.make("Boat"),
          cost: { _tag: "Fixed" as const, amount: dollars(90000) },
          priority: Priority.make(99),
          deadline: day("2026-11-13"),
          after: []
        }
      ]
    }

    const entries = onDay(feedOf(rushed, Sample.forecastFor(rushed)), day("2026-11-13"))

    expect(entries.map((entry) => entry._tag)).toEqual(["Payday", "Missed"])
    expect(entries[1]).toEqual({ _tag: "Missed", day: day("2026-11-13"), label: "Boat" })
  })

  it("an expense ending outside the plan's window, or once only, is not a milestone that frees anything", () => {
    const ended = feedOf(
      {
        ...Sample.plan,
        expenses: Sample.plan.expenses.map((expense) =>
          expense.name === "Gym" ? { ...expense, cadence: { _tag: "Once" as const, day: day("2027-07-15") } } : expense
        )
      },
      Sample.forecastFor(Sample.plan, day("2027-06-30"))
    ).filter((entry) => entry._tag === "Ends")

    expect(ended.map((entry) => entry._tag === "Ends" && entry.label)).toEqual(["Consumer proposal", "Car"])

    const gymOnce = stillWaiting({
      ...Sample.plan,
      expenses: Sample.plan.expenses.map((expense) =>
        expense.name === "Gym" ? { ...expense, cadence: { _tag: "Once" as const, day: day("2027-07-15") } } : expense
      )
    })

    expect(
      feedOf(gymOnce, Sample.forecastFor(gymOnce)).find((entry) => entry._tag === "Ends" && entry.label === "Gym")
    ).toMatchObject({ every: null })
  })
})

describe("where the timeline ends", () => {
  it("ends on the day the last wish is funded, and runs on while a wish is still waiting", () => {
    const forecast = Sample.forecastFor()

    const last =
      forecast.funded
        .map((each) => each.day)
        .toSorted()
        .at(-1) ?? ""

    const big = {
      ...Sample.plan,
      wishes: [
        ...Sample.plan.wishes,
        {
          id: WishId.make("01900000-0000-7000-8000-a00000000098"),
          name: WishName.make("A house, cash"),
          cost: { _tag: "Fixed" as const, amount: dollars(900000) },
          priority: Priority.make(98),
          after: []
        }
      ]
    }

    expect(forecast.waiting).toEqual([])
    expect(feed.at(-1)?.day).toBe(last)
    expect((feedOf(big, Sample.forecastFor(big)).at(-1)?.day ?? "") > last).toBe(true)
  })
})

describe("paychecks and other income", () => {
  it("only the paycheck, the biggest regular income, starts a pay period; other income has no expenses of its own", () => {
    const gig = {
      id: IncomeId.make("01900000-0000-7000-8000-b00000000099"),
      name: IncomeName.make("Gig"),
      cadence: { _tag: "Monthly" as const, day: DayOfMonth.make(9) },
      landing: "onTheDay" as const,
      amounts: [{ from: day("2026-01-01"), amount: dollars(192.34) }] as const,
      startsOn: day("2026-01-01")
    }

    const withJoon = { ...Sample.plan, incomes: [gig] }
    const entries = feedOf(withJoon, Sample.forecastFor(withJoon))

    expect(onDay(entries, day("2026-11-09"))[0]).toMatchObject({
      _tag: "Payday",
      earned: [{ label: "Gig" }],
      expenses: null
    })
    expect(onDay(entries, day("2026-10-30"))[0]).toMatchObject({ expenses: dollars(4741) })
  })

  it("with no regular income, nothing starts a pay period", () => {
    const lumpsOnly = { ...Sample.plan, schedule: null }

    const paydays = feedOf(lumpsOnly, Sample.forecastFor(lumpsOnly)).flatMap((entry) =>
      entry._tag === "Payday" ? [entry.expenses] : []
    )

    expect(paydays.length).toBeGreaterThan(0)
    expect(paydays.every((expenses) => expenses === null)).toBe(true)
  })
})

describe("the timeline, in words", () => {
  const share = {
    label: "Savings 2026",
    amount: dollars(1000),
    balance: dollars(6020),
    cost: dollars(11000),
    full: false
  }

  it("says where each wish stands after its share", () => {
    expect(progressOf(share)).toBe("$6,020 of $11,000")
    expect(progressOf({ ...share, full: true })).toBe("Full 🎉")
    expect(progressOf({ ...share, cost: null })).toBe("now $6,020")
  })

  it("names a payday after its one income, or calls several money in", () => {
    const pay = { label: "Pay", amount: dollars(7312.73), once: false }

    expect(titleOf([pay])).toBe("Pay")
    expect(titleOf([pay, { label: "Bonus", amount: dollars(500), once: true }])).toBe("Money in")
  })

  it("says what an ending expense frees up", () => {
    expect(freedText({ freed: dollars(150.62), every: "every two weeks" })).toBe(
      "+$150.62 every two weeks to your Wish Farm from here on"
    )
    expect(freedText({ freed: dollars(400), every: null })).toBe("Nothing more to pay")
  })
})
