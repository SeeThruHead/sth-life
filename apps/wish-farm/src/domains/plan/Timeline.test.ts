import { describe, expect, it } from "@effect/vitest"
import * as fc from "fast-check"
import { Day, addDays } from "@sth-life/kernel/Day.ts"
import { ExpenseId, IncomeId, LumpSumId, WishId } from "../../kernel/Ids.ts"
import { cents, dollars } from "../../kernel/Money.ts"
import { ExpenseName } from "./Expense.ts"
import type { Expense } from "./Expense.ts"
import { DayOfMonth, IncomeName, LumpSumName } from "./Income.ts"
import type { Income, LumpSum, PaySchedule } from "./Income.ts"
import { defaultAllocation } from "./Allocation.ts"
import { forecast as plan } from "./Timeline.ts"
import type { Forecast, Movement, PlanInput } from "./Timeline.ts"
import { Priority, WishName, kindOf } from "./Wish.ts"
import type { Wish } from "./Wish.ts"

const day = Day.make
const today = day("2026-10-23")

const id = (prefix: string, index: number) => `01900000-0000-7000-8000-${prefix}${String(index).padStart(11, "0")}`

const pay = (net: number): PaySchedule => ({
  cadence: { _tag: "SemiMonthly" },
  landing: "dayBefore",
  amounts: [{ from: day("2026-01-01"), net: dollars(net) }]
})

const bill = (index: number, name: string, amount: number, overrides: Partial<Expense> = {}): Expense => ({
  id: ExpenseId.make(id("e", index)),
  name: ExpenseName.make(name),
  kind: "bill",
  cadence: { _tag: "Monthly", day: DayOfMonth.make(1) },
  amounts: [{ from: day("2026-01-01"), amount: dollars(amount) }],
  startsOn: day("2026-01-01"),
  ...overrides
})

const wish = (index: number, name: string, amount: number, overrides: Partial<Wish> = {}): Wish => ({
  id: WishId.make(id("a", index)),
  name: WishName.make(name),
  cost: { _tag: "Fixed", amount: dollars(amount) },
  priority: Priority.make(index),
  after: [],
  ...overrides
})

const lump = (index: number, amount: number, on: Day): LumpSum => ({
  id: LumpSumId.make(id("c", index)),
  name: LumpSumName.make("Bonus"),
  amount: dollars(amount),
  day: on
})

const input = (overrides: Partial<PlanInput>): PlanInput => ({
  today,
  until: addDays(today, 365),
  cash: dollars(0),
  floor: dollars(0),
  schedule: pay(5000),
  lumpSums: [],
  incomes: [],
  expenses: [],
  wishes: [],
  allocation: defaultAllocation,
  held: new Map(),
  ...overrides
})

const movements = (result: Forecast): ReadonlyArray<{ readonly day: Day; readonly movement: Movement }> =>
  result.ledger.flatMap((entry) => entry.movements.map((movement) => ({ day: entry.day, movement })))

const fundedOn = (result: Forecast, wishId: string) => result.funded.get(WishId.make(wishId))

const savedOn = (result: Forecast, on: string) =>
  movements(result).flatMap(({ day: when, movement }) =>
    when === on && movement._tag === "Saved" && movement.amount > 0 ? [[movement.label, movement.amount]] : []
  )

describe("the plan, worked through", () => {
  it("a bill is paid first from the money already in its budget categories, earliest due first, and only the rest from cash", () => {
    const rent = bill(1, "Rent", 1000, { fundedFrom: ["c-rent"] })
    const phone = bill(2, "Phone", 150, { categoryId: "c-phone" })

    const result = plan(
      input({
        schedule: undefined,
        cash: dollars(5000),
        until: addDays(today, 120),
        expenses: [rent, phone],
        held: new Map([
          ["c-rent", dollars(2500)],
          ["c-phone", dollars(150)],
          ["c-other", dollars(9999)]
        ])
      })
    )

    const paid = movements(result).flatMap(({ day: on, movement }) =>
      movement._tag === "Paid" ? [[on, movement.label, movement.amount]] : []
    )

    expect(paid.filter(([, label]) => label === "Rent").map(([, , amount]) => amount)).toEqual([
      dollars(0),
      dollars(0),
      dollars(500),
      dollars(1000)
    ])
    expect(paid.filter(([, label]) => label === "Phone").map(([, , amount]) => amount)).toEqual([
      dollars(0),
      dollars(150),
      dollars(150),
      dollars(150)
    ])
  })

  it("a wish is funded on the payday the cash covers it, and leftover rolls to the next wish that day", () => {
    const result = plan(input({ wishes: [wish(1, "Tablet", 1700), wish(2, "Ray-Bans", 587)] }))

    expect(fundedOn(result, id("a", 1))).toBe("2026-10-30")
    expect(fundedOn(result, id("a", 2))).toBe("2026-10-30")
  })

  it("bills are paid on their day before anything is saved", () => {
    const rent = bill(1, "Rent", 1140, { cadence: { _tag: "Monthly", day: DayOfMonth.make(30) } })
    const result = plan(input({ expenses: [rent], wishes: [wish(1, "Tablet", 3900)] }))

    expect(fundedOn(result, id("a", 1))).toBe("2026-11-13")
  })

  it("paying off a debt stops its payments the day the payoff is funded, and the money flows on", () => {
    const car = bill(1, "Car", 229, {
      kind: "debt",
      cadence: { _tag: "Biweekly", from: day("2026-10-30") },
      balance: { amount: dollars(2000), asOf: today }
    })

    const payoff = wish(1, "Pay off the loan", 0, { cost: { _tag: "PaysOff", expenseId: car.id } })
    const result = plan(input({ expenses: [car], wishes: [payoff, wish(2, "Electric board", 5800)] }))

    const carPayments = movements(result).filter(
      ({ movement }) => movement._tag === "Paid" && movement.expenseId === car.id
    )

    expect(fundedOn(result, id("a", 1))).toBe("2026-10-30")
    expect(result.ended.get(car.id)).toBe("2026-10-30")
    expect(carPayments.map(({ day: paid }) => paid)).toEqual(["2026-10-30"])
  })

  it("a debt left alone ends by itself when its balance is paid down", () => {
    const proposal = bill(1, "Consumer proposal", 245, { kind: "debt", balance: { amount: dollars(600), asOf: today } })
    const result = plan(input({ expenses: [proposal] }))
    const paid = movements(result).flatMap(({ movement }) => (movement._tag === "Paid" ? [movement.amount] : []))

    expect(paid).toEqual([dollars(245), dollars(245), dollars(110)])
    expect(result.ended.get(proposal.id)).toBe("2027-01-01")
  })

  it("each payday splits what's left between the next treat and the next saving, 60 to 40", () => {
    const result = plan(input({ wishes: [wish(1, "Tablet", 8000), wish(2, "Savings", 20000, { kind: "saving" })] }))

    expect(savedOn(result, "2026-10-30")).toEqual([
      ["Tablet", dollars(3000)],
      ["Savings", dollars(2000)]
    ])
  })

  it("money owed from overspending comes out of the next pay before any wish gets money", () => {
    const result = plan(input({ cash: -50000, wishes: [wish(1, "Tablet", 8000)] }))

    expect(savedOn(result, "2026-10-30")).toEqual([["Tablet", dollars(4500)]])
  })

  it("a treat a little short takes up to the borrow limit from savings, and savings gets it back next payday", () => {
    const result = plan(
      input({
        wishes: [wish(1, "Tablet", 3400), wish(2, "Savings", 20000, { kind: "saving" }), wish(3, "Ray-Bans", 9000)]
      })
    )

    expect(savedOn(result, "2026-10-30")).toEqual([
      ["Tablet", dollars(3400)],
      ["Savings", dollars(1600)]
    ])
    expect(savedOn(result, "2026-11-13")).toEqual([
      ["Ray-Bans", dollars(2600)],
      ["Savings", dollars(2400)]
    ])
  })

  it("a treat too far short to borrow for waits for its share instead", () => {
    const result = plan(
      input({
        allocation: { ...defaultAllocation, borrowLimit: dollars(100) },
        wishes: [wish(1, "Tablet", 3400), wish(2, "Savings", 20000, { kind: "saving" })]
      })
    )

    expect(savedOn(result, "2026-10-30")).toEqual([
      ["Tablet", dollars(3000)],
      ["Savings", dollars(2000)]
    ])
  })

  it("a deadline is met by an even share each payday before it, and the rest is split as usual", () => {
    const result = plan(
      input({
        wishes: [
          wish(1, "Tablet", 30000),
          wish(2, "Savings", 6000, { kind: "saving", deadline: day("2026-11-30") }),
          wish(3, "Buffer fund", 30000, { kind: "saving" })
        ]
      })
    )

    expect(savedOn(result, "2026-10-30")).toEqual([
      ["Savings", dollars(2000)],
      ["Tablet", dollars(1800)],
      ["Savings", dollars(1200)]
    ])
    expect((fundedOn(result, id("a", 2)) ?? "9999") <= "2026-11-30").toBe(true)
    expect(result.missed).toEqual([])
  })

  it("a wish that starts on a date gets nothing before it, then spreads its deadline over the paydays from there", () => {
    const result = plan(
      input({
        until: day("2027-03-01"),
        wishes: [
          wish(1, "FHSA 2026", 2000, { kind: "saving", deadline: day("2026-12-31") }),
          wish(2, "FHSA 2027", 8000, { kind: "saving", deadline: day("2027-12-31"), startsOn: day("2027-01-01") })
        ]
      })
    )

    const early = movements(result).filter(
      ({ day: when, movement }) => when < "2027-01-01" && movement._tag === "Saved" && movement.label === "FHSA 2027"
    )

    const first = movements(result).find(
      ({ movement }) => movement._tag === "Saved" && movement.label === "FHSA 2027" && movement.amount > 0
    )

    expect(early).toEqual([])
    expect(first?.day.slice(0, 7)).toBe("2027-01")
  })

  it("with only treats or only savings left, that side gets everything", () => {
    const treats = plan(input({ wishes: [wish(1, "Tablet", 8000)] }))
    const savings = plan(input({ wishes: [wish(1, "Savings", 8000, { kind: "saving" })] }))

    expect(savedOn(treats, "2026-10-30")).toEqual([["Tablet", dollars(5000)]])
    expect(savedOn(savings, "2026-10-30")).toEqual([["Savings", dollars(5000)]])
  })

  it("what's already saved toward a wish counts, and a wish already full is funded on day one", () => {
    const result = plan(
      input({
        wishes: [
          wish(1, "Tablet", 1700, { saved: { amount: dollars(1700), asOf: today } }),
          wish(2, "Ray-Bans", 3587, { saved: { amount: dollars(3000), asOf: today } })
        ]
      })
    )

    expect(fundedOn(result, id("a", 1))).toBe(today)
    expect(savedOn(result, "2026-10-30")).toEqual([["Ray-Bans", dollars(587)]])
    expect(
      movements(result).find(({ movement }) => movement._tag === "Saved" && movement.label === "Ray-Bans")?.movement
    ).toMatchObject({ balance: dollars(3587), funded: true })
  })

  it("a payoff counts as saving unless it says otherwise", () => {
    expect(kindOf(wish(1, "Tablet", 1))).toBe("treat")
    expect(kindOf({ ...wish(1, "Car", 0), cost: { _tag: "PaysOff", expenseId: ExpenseId.make(id("e", 1)) } })).toBe(
      "saving"
    )
    expect(kindOf(wish(1, "Course", 1, { kind: "saving" }))).toBe("saving")
  })

  it("a deadline that can't be met is reported, not hidden", () => {
    const result = plan(input({ wishes: [wish(1, "Car", 50000, { deadline: day("2026-11-30") })] }))

    expect(result.missed).toEqual([WishId.make(id("a", 1))])
  })

  it("a wish waits for the wishes it comes after, and the cash floor is never spent", () => {
    const result = plan(
      input({
        cash: dollars(1000),
        floor: dollars(1000),
        wishes: [
          wish(1, "Emergency fund", 2000),
          wish(2, "New laptop", 1000, { after: [WishId.make(id("a", 3))] }),
          wish(3, "Cushion", 500)
        ]
      })
    )

    expect(fundedOn(result, id("a", 1))).toBe("2026-10-30")
    expect(fundedOn(result, id("a", 3))).toBe("2026-10-30")
    expect(fundedOn(result, id("a", 2))).toBe("2026-10-30")
    expect(result.ledger.every((entry) => entry.cash >= dollars(1000))).toBe(true)
  })

  it("a debt with nothing left owing is never charged, and paying it off costs nothing", () => {
    const cleared = bill(1, "Old loan", 300, { kind: "debt", balance: { amount: dollars(0), asOf: today } })
    const untracked = bill(2, "Gym", 50)

    const result = plan(
      input({
        schedule: undefined,
        expenses: [cleared, untracked],
        wishes: [wish(1, "Cancel the gym", 0, { cost: { _tag: "PaysOff", expenseId: untracked.id } })]
      })
    )

    const charged = movements(result).flatMap(({ movement }) => (movement._tag === "Paid" ? [movement.label] : []))

    expect(charged).toEqual([])
    expect(fundedOn(result, id("a", 1))).toBe("2026-10-23")
    expect(result.ended.get(untracked.id)).toBe("2026-10-23")
  })

  it("money for bills due before the next pay is kept back, so saving never overdraws", () => {
    const rent = bill(1, "Rent", 1140, { cadence: { _tag: "Monthly", day: DayOfMonth.make(1) } })

    const result = plan(
      input({
        cash: dollars(0),
        floor: dollars(100),
        expenses: [rent],
        wishes: [wish(1, "Savings", 11000, { deadline: day("2026-12-31") })]
      })
    )

    expect(result.ledger.every((entry) => entry.cash >= dollars(100))).toBe(true)
    expect(fundedOn(result, id("a", 1))).toBe("2026-11-29")
  })

  it("a lump sum lands on its day", () => {
    const result = plan(
      input({
        schedule: undefined,
        lumpSums: [lump(1, 8432, day("2027-03-15"))],
        wishes: [wish(1, "Refund wish", 8000)]
      })
    )

    expect(fundedOn(result, id("a", 1))).toBe("2027-03-15")
  })

  it("every income in the list pays in on its days, named, and says whether it comes once and whether it's an average", () => {
    const gig: Income = {
      id: IncomeId.make("01900000-0000-7000-8000-b00000000001"),
      name: IncomeName.make("Gig"),
      cadence: { _tag: "Monthly", day: DayOfMonth.make(9) },
      landing: "onTheDay",
      amounts: [{ from: day("2026-01-01"), amount: dollars(192.34) }],
      startsOn: day("2026-01-01")
    }

    const refund: Income = {
      ...gig,
      estimate: true,
      id: IncomeId.make("01900000-0000-7000-8000-b00000000002"),
      name: IncomeName.make("Tax refund"),
      cadence: { _tag: "Once", day: day("2026-12-15") },
      amounts: [{ from: day("2026-01-01"), amount: dollars(8432) }]
    }

    const result = plan(input({ schedule: undefined, incomes: [gig, refund], until: day("2026-12-31") }))
    const earned = movements(result).filter(({ movement }) => movement._tag === "Income")

    expect(earned.map(({ day: on, movement }) => [on, movement])).toEqual([
      ["2026-11-09", { _tag: "Income", label: "Gig", amount: dollars(192.34), once: false, estimate: false }],
      ["2026-12-09", { _tag: "Income", label: "Gig", amount: dollars(192.34), once: false, estimate: false }],
      ["2026-12-15", { _tag: "Income", label: "Tax refund", amount: dollars(8432), once: true, estimate: true }]
    ])
  })
})

const inputs = fc
  .record({
    net: fc.integer({ min: 0, max: 6000 }),
    cash: fc.integer({ min: 0, max: 5000 }),
    floor: fc.integer({ min: 0, max: 2000 }),
    expenses: fc.array(
      fc.record({
        amount: fc.integer({ min: 1, max: 1500 }),
        dom: fc.integer({ min: 1, max: 31 }),
        biweekly: fc.boolean(),
        endsIn: fc.option(fc.integer({ min: 0, max: 200 }), { nil: undefined }),
        balance: fc.option(fc.integer({ min: 1, max: 9000 }), { nil: undefined })
      }),
      { maxLength: 4 }
    ),
    wishes: fc.array(
      fc.record({
        amount: fc.integer({ min: 1, max: 12000 }),
        deadlineIn: fc.option(fc.integer({ min: 0, max: 300 }), { nil: undefined }),
        paysOff: fc.option(fc.integer({ min: 1, max: 4 }), { nil: undefined }),
        saving: fc.boolean()
      }),
      { maxLength: 6 }
    ),
    lumps: fc.array(fc.record({ amount: fc.integer({ min: 1, max: 9000 }), in: fc.integer({ min: 0, max: 300 }) }), {
      maxLength: 2
    })
  })
  .map((drawn): PlanInput => {
    const expenses = drawn.expenses.map((spec, index) =>
      bill(index + 1, `Expense ${index + 1}`, spec.amount, {
        kind: spec.balance === undefined ? "bill" : "debt",
        cadence: spec.biweekly
          ? { _tag: "Biweekly", from: addDays(today, spec.dom % 14) }
          : { _tag: "Monthly", day: DayOfMonth.make(spec.dom) },
        ...(spec.endsIn === undefined ? {} : { endsOn: addDays(today, spec.endsIn) }),
        ...(spec.balance === undefined ? {} : { balance: { amount: dollars(spec.balance), asOf: today } })
      })
    )

    const debts = expenses.filter((expense) => expense.balance !== undefined)

    const debtOf = (spec: (typeof drawn.wishes)[number]) =>
      spec.paysOff === undefined ? undefined : debts[spec.paysOff % Math.max(1, debts.length)]

    const wishes = drawn.wishes.map((spec, index) => {
      const debt = debtOf(spec)
      const claimed = drawn.wishes.slice(0, index).some((earlier) => debt !== undefined && debtOf(earlier) === debt)
      const target = claimed ? undefined : debt

      return wish(index + 1, `Wish ${index + 1}`, spec.amount, {
        ...(spec.saving ? { kind: "saving" as const } : {}),
        ...(spec.deadlineIn === undefined ? {} : { deadline: addDays(today, spec.deadlineIn) }),
        ...(target === undefined ? {} : { cost: { _tag: "PaysOff", expenseId: target.id } })
      })
    })

    return input({
      until: addDays(today, 400),
      schedule: pay(drawn.net),
      cash: dollars(drawn.cash),
      floor: dollars(drawn.floor),
      expenses,
      wishes,
      lumpSums: drawn.lumps.map((spec, index) => lump(index + 1, spec.amount, addDays(today, spec.in)))
    })
  })

const signed = (movement: Movement): number => {
  if (movement._tag === "Income" || movement._tag === "Returned") return movement.amount

  if (movement._tag === "Paid" || movement._tag === "Saved") return -movement.amount

  return 0
}

describe("the plan, for any money", { timeout: 30_000 }, () => {
  it("money is conserved: every day's cash is the day before plus what came in, minus what went out", () => {
    fc.assert(
      fc.property(inputs, (drawn) => {
        const result = plan(drawn)

        const closing = result.ledger.reduce<number>((cash, entry) => {
          const expected = entry.movements.reduce((total, movement) => total + signed(movement), cash)
          expect(entry.cash).toBe(expected)

          return entry.cash
        }, drawn.cash)

        expect(result.cash).toBe(closing)
      })
    )
  })

  it("nothing is charged after its end, its paid-off day or its last cent of balance", () => {
    fc.assert(
      fc.property(inputs, (drawn) => {
        const result = plan(drawn)

        const paid = movements(result).flatMap(({ day: on, movement }) =>
          movement._tag === "Paid" ? [{ on, movement }] : []
        )

        drawn.expenses.forEach((expense) => {
          const charges = paid.filter(({ movement }) => movement.expenseId === expense.id)
          const ended = result.ended.get(expense.id)
          const total = charges.reduce((sum, { movement }) => sum + movement.amount, 0)

          charges.forEach(({ on }) => {
            expect(expense.endsOn === undefined || on <= expense.endsOn).toBe(true)
            expect(ended === undefined || on <= ended).toBe(true)
          })
          expect(expense.balance === undefined || total <= expense.balance.amount).toBe(true)
        })
      })
    )
  })

  it("a wish without a deadline gets money only once every earlier wish of its kind is full", () => {
    fc.assert(
      fc.property(inputs, (drawn) => {
        const result = plan(drawn)

        movements(result).forEach(({ day: on, movement }) => {
          if (movement._tag !== "Saved" || movement.amount === 0) return
          const receiver = drawn.wishes.find((each) => each.id === movement.wishId)

          if (receiver === undefined || receiver.deadline !== undefined) return

          const earlier = drawn.wishes.filter(
            (each) => each.priority < receiver.priority && kindOf(each) === kindOf(receiver)
          )

          earlier.forEach((each) => expect((result.funded.get(each.id) ?? "9999-12-31") <= on).toBe(true))
        })
      })
    )
  })

  it("more money never makes a deadline missed", () => {
    fc.assert(
      fc.property(
        inputs,
        fc.integer({ min: 1, max: 9000 }),
        fc.integer({ min: 0, max: 300 }),
        (drawn, amount, after) => {
          const before = plan(drawn)
          const richer = plan({ ...drawn, lumpSums: [...drawn.lumpSums, lump(9, amount, addDays(today, after))] })

          richer.missed.forEach((missed) => expect(before.missed).toContain(missed))
        }
      )
    )
  })

  it("amounts are whole cents", () => {
    fc.assert(
      fc.property(inputs, (drawn) => {
        movements(plan(drawn)).forEach(({ movement }) => {
          expect(Number.isInteger("amount" in movement ? movement.amount : 0)).toBe(true)
        })
      })
    )
    expect(cents(12.4)).toBe(12)
  })
})
