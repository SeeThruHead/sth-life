import { describe, expect, it } from "vitest"
import { Struct } from "effect"
import { Day } from "@sth-life/kernel/Day.ts"
import { dollars } from "../../../kernel/Money.ts"
import * as Sample from "../../sample/sample.ts"
import * as Props from "./props.ts"
import { layoutFor, pagePropsFrom, propsFrom } from "./props.ts"
import { feedOf } from "./feed.ts"
import { initial } from "./update.ts"

const forecast = Sample.forecastFor()

describe("plan page", () => {
  it("shows the plan as the Wish Farm timeline", () => {
    expect(propsFrom(Sample.plan, forecast, "soft").feed).toEqual(feedOf(Sample.plan, forecast))
  })

  it("with no pay planned, the wishes wait in plan order with what each still needs", () => {
    const props = propsFrom(Sample.cashOnly, Sample.forecastFor(Sample.cashOnly), "soft")
    const order = Sample.cashOnly.wishes.toSorted((a, b) => a.priority - b.priority).map((wish) => wish.name)

    expect(props.projected).toBe(false)
    expect(props.feed.every((entry) => entry._tag !== "Payday")).toBe(true)
    expect(props.waiting.map((wish) => wish.name)).toEqual(
      order.filter((name) => props.waiting.some((wish) => wish.name === name))
    )
    expect(props.waiting.every((wish) => wish.left > 0)).toBe(true)
  })

  it("a new account has not started, and wishes that never fit are listed as waiting", () => {
    const fresh = propsFrom(Sample.emptyPlan, Sample.forecastFor(Sample.emptyPlan), "soft")
    const full = propsFrom(Sample.plan, Sample.forecastFor(Sample.plan, Day.make("2026-11-30")), "calm")

    expect(fresh.started).toBe(false)
    expect(fresh.feed).toEqual([])
    expect(full.started).toBe(true)
    expect(full.look).toBe("calm")
    expect(full.today).toBe("2026-10-23")
    expect(full.projected).toBe(true)
    expect(full.waiting.map((wish) => wish.name)).toContain("New laptop")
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

const of = (kind: Parameters<typeof Props.shown>[0]["kind"], amount: number | null) =>
  Props.shown({ kind, label: "X", amount })

describe("plan days on screen", () => {
  it("phones get the compact layout, folds the medium one and tablets the wide one", () => {
    expect([layoutFor(390), layoutFor(599), layoutFor(600), layoutFor(1023), layoutFor(1024)]).toEqual([
      "compact",
      "compact",
      "medium",
      "medium",
      "wide"
    ])
    expect(pagePropsFrom(Sample.plan, forecast, "calm", initial, 720)).toMatchObject({ layout: "medium", ui: initial })
  })

  it("calendar cells round amounts to whole dollars", () => {
    expect(Props.shown({ kind: "pay", label: "Pay", amount: dollars(7312.73) }).brief).toBe("+$7,313")
  })

  it("each kind of event reads as money in, money set aside or a milestone", () => {
    expect([
      of("pay", dollars(10)),
      of("windfall", dollars(10)),
      of("save", dollars(10)),
      of("funded", dollars(10)),
      of("stops", null),
      of("missed", null)
    ]).toEqual([
      { tone: "in", label: "X", amount: "+$10", brief: "+$10" },
      { tone: "in", label: "X", amount: "+$10", brief: "+$10" },
      { tone: "save", label: "X", amount: "→ $10", brief: "→ $10" },
      { tone: "wish", label: "X", amount: "$10 ✓", brief: "$10 ✓" },
      { tone: "ends", label: "X", amount: "Payments stop", brief: "" },
      { tone: "warning", label: "X", amount: "Deadline missed", brief: "" }
    ])
  })

  it("wishes bought early say when and from where, with what's left to put back; tagged purchases nobody matched are listed with the wishes to pick from", () => {
    const props = propsFrom(Sample.withPurchases, Sample.forecastFor(Sample.withPurchases), "soft")

    expect(props.boughtEarly).toEqual([
      { name: "Tablet", detail: "Bought Tue 20 Oct from Discretionary, $1,400 left to put back" },
      { name: "Meta Sunglasses Gen 2", detail: "Bought Wed 21 Oct from its own savings" }
    ])
    expect(props.unmatched).toEqual([{ lineId: "t-9", memo: "Gift #wf", detail: "Thu 22 Oct, $80" }])
    expect(props.wishChoices.map((each) => each.label)).toEqual([
      "Tablet",
      "Meta Sunglasses Gen 2",
      "Savings 2026",
      "Buffer fund",
      "Electric board",
      "New laptop"
    ])
    expect(propsFrom(Sample.plan, forecast, "soft").boughtEarly).toEqual([])

    const unsaved = {
      ...Sample.withPurchases,
      wishes: Sample.withPurchases.wishes.map((wish) => Struct.omit(wish, ["saved"]))
    }

    expect(propsFrom(unsaved, forecast, "soft").boughtEarly[0]?.detail).toBe(
      "Bought Tue 20 Oct from Discretionary, $1,800 left to put back"
    )
    const unlinked = { ...Sample.withPurchases, expenses: [] }
    expect(propsFrom(unlinked, forecast, "soft").boughtEarly[0]?.detail).toBe(
      "Bought Tue 20 Oct from Discretionary, $1,400 left to put back. Link the expense you spend from Discretionary to it in Setup, so Wish Farm can see it being put back"
    )
  })
})
