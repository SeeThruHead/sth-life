import { assert, describe, it } from "@effect/vitest"
import * as fc from "fast-check"
import { Day } from "@sth-life/kernel/Day.ts"
import { dollars } from "../../kernel/Money.ts"
import { fundingState, progressOf, statusOf } from "./Funding.ts"

const category = (assigned: number, spent: number, target: number | null, targetDate: Day | null = null) => ({
  assigned: dollars(assigned),
  spent: dollars(spent),
  available: dollars(assigned - spent),
  target: target === null ? null : dollars(target),
  targetDate
})

describe("Funding", () => {
  it("a category's available money reads as overspent, funded, underfunded or zero", () => {
    assert.strictEqual(fundingState({ available: -45 }), "overspent")
    assert.strictEqual(fundingState({ available: -45, targetMet: true }), "overspent")
    assert.strictEqual(fundingState({ available: 0, targetMet: true }), "funded")
    assert.strictEqual(fundingState({ available: 100, underfunded: true }), "underfunded")
    assert.strictEqual(fundingState({ available: 250 }), "funded")
    assert.strictEqual(fundingState({ available: 0 }), "zero")
  })

  it("the line under a category says what happened to its money, against its target when it has one", () => {
    assert.deepStrictEqual(statusOf(category(80, 95, null)), {
      _tag: "Overspent",
      spent: dollars(95),
      assigned: dollars(80)
    })
    assert.deepStrictEqual(statusOf(category(150, 175, 150)), {
      _tag: "Overspent",
      spent: dollars(175),
      assigned: dollars(150)
    })
    assert.deepStrictEqual(statusOf(category(40, 38, null)), { _tag: "Quiet" })
    assert.deepStrictEqual(statusOf({ ...category(0, 0, 600, Day.make("2026-12-01")), available: dollars(-100) }), {
      _tag: "MoreNeeded",
      needed: dollars(100),
      by: Day.make("2026-12-01")
    })
    assert.deepStrictEqual(statusOf(category(1800, 1800, 1800)), { _tag: "FullySpent" })
    assert.deepStrictEqual(statusOf(category(500, 320, 500)), {
      _tag: "Spent",
      spent: dollars(320),
      target: dollars(500)
    })
    assert.deepStrictEqual(statusOf(category(50, 0, 250)), { _tag: "MoreNeeded", needed: dollars(200), by: null })
    assert.deepStrictEqual(statusOf(category(250, 0, 250)), { _tag: "Funded" })
  })

  it("the bar shows what's left solid, what's spent striped, and overspending striped red, on one scale", () => {
    assert.deepStrictEqual(progressOf({ assigned: 0, spent: 0, target: null }), { left: 0, spent: 0, over: 0 })
    assert.deepStrictEqual(progressOf({ assigned: 500, spent: 200, target: null }), { left: 0.6, spent: 0.4, over: 0 })
    assert.deepStrictEqual(progressOf({ assigned: 200, spent: 0, target: 500 }), { left: 0.4, spent: 0, over: 0 })
    assert.deepStrictEqual(progressOf({ assigned: 500, spent: 800, target: null }), {
      left: 0,
      spent: 0.625,
      over: 0.375
    })
  })

  it("the bar's parts never add up to more than the whole", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: -10_000, max: 10_000 }),
        fc.integer({ min: 0, max: 10_000 }),
        fc.option(fc.integer({ min: 0, max: 10_000 }), { nil: null }),
        (assigned, spent, target) => {
          const bar = progressOf({ assigned, spent, target })

          return (
            bar.left + bar.spent + bar.over <= 1 + 1e-9 && [bar.left, bar.spent, bar.over].every((part) => part >= 0)
          )
        }
      )
    )
  })
})
