import { describe, expect, it } from "vitest"
import { Option } from "effect"
import * as Form from "@sth-life/framework/Form.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { Domain, Emoji, SiteImage } from "../../../features/transactions/View.ts"
import { PayeeId } from "../../../kernel/Ids.ts"
import { milliunits } from "../../../kernel/Money.ts"
import { budget } from "../../sample/sample.ts"
import { accountId } from "../../sample/accounts.ts"
import { categoryId } from "../../sample/budget.ts"
import { payees } from "../../sample/payees.ts"
import { Message, OutMessage, missingSites, picking, update } from "./update.ts"
import type { Context, Model } from "./update.ts"

const context: Context = { budget, accountId: Option.none() }

const unknownPayee = PayeeId.make("01900000-0000-7000-8000-0000000000ff")

const run = (model: Model, messages: ReadonlyArray<Message>, within: Context = context) =>
  messages.reduce(
    (state: { model: Model; out: ReadonlyArray<OutMessage> }, message) => {
      const next = update(state.model, message, within)

      return { model: next.model, out: next.outMessage === undefined ? state.out : [...state.out, next.outMessage] }
    },
    { model, out: [] }
  )

const payeeNamed = (name: string) => {
  const found = payees.find((payee) => payee.name === name)

  if (found === undefined) throw new Error(`no sample payee ${name}`)

  return found
}

const entering = (name: string, within: Context = context) =>
  run(picking, [Message.Chose({ payeeId: payeeNamed(name).id })], within).model

const fieldsOf = (model: Model) => {
  if (model._tag !== "Entering") throw new Error("expected the entry form")

  return model
}

const untouchedWhilePicking: ReadonlyArray<Message> = [
  Message.TypedAmount({ text: "1" }),
  Message.ChoseDirection({ direction: "inflow" }),
  Message.ChoseAccount({ accountId: "x" }),
  Message.TypedDate({ text: "x" }),
  Message.TypedMemo({ text: "x" }),
  Message.ToggledCleared(),
  Message.OpenedCategories(),
  Message.ClosedCategories(),
  Message.SearchedCategories({ text: "x" }),
  Message.ChoseCategory({ key: "ready" }),
  Message.ChoseFirstCategory({ orClose: true }),
  Message.Saved(),
  Message.SaveLanded(),
  Message.SaveFailed(),
  Message.Focused(),
  Message.UsedSite(),
  Message.UsedEmoji({ emoji: "🛒" }),
  Message.UsedDefault()
]

const untouchedWhileEntering: ReadonlyArray<Message> = [
  Message.Searched({ text: "x" }),
  Message.Chose({ payeeId: payeeNamed("Costco").id }),
  Message.ChoseTyped(),
  Message.ToggledEditing(),
  Message.Pinned({ payeeId: payeeNamed("Costco").id }),
  Message.Unpinned({ payeeId: payeeNamed("Costco").id }),
  Message.EditedIcon({ payeeId: payeeNamed("Costco").id }),
  Message.TypedSite({ text: "x" }),
  Message.LeftSite(),
  Message.UsedSite(),
  Message.UsedEmoji({ emoji: "🛒" }),
  Message.UsedDefault(),
  Message.ClosedIcon(),
  Message.FoundIcons(),
  Message.Focused()
]

describe("choosing who was paid", () => {
  it("starts the entry with the payee's latest category, account and direction, cleared as the budget says", () => {
    const loblaws = fieldsOf(entering("Loblaws"))
    const paycheck = fieldsOf(entering("ACME Corp"))
    const uncleared = fieldsOf(entering("Loblaws", { ...context, budget: { ...budget, enteredCleared: false } }))

    expect(loblaws).toMatchObject({
      payee: "Loblaws",
      amount: "",
      direction: "outflow",
      category: `category:${categoryId(5)}`,
      accountId: accountId(1),
      date: budget.today,
      cleared: true
    })
    expect(paycheck).toMatchObject({ direction: "inflow", category: "ready" })
    expect(uncleared.cleared).toBe(false)
  })

  it("starts a payee never used, or one typed in, blank in the account on screen or the first budget account", () => {
    const typed = run(picking, [Message.Searched({ text: "  Bakery  " }), Message.ChoseTyped()]).model

    const here = run(picking, [Message.Searched({ text: "Bakery" }), Message.ChoseTyped()], {
      ...context,
      accountId: Option.some(accountId(3))
    }).model

    const unused = fieldsOf(entering("Farmers Market"))

    expect(fieldsOf(typed)).toMatchObject({ payee: "Bakery", category: "", accountId: accountId(1) })
    expect(fieldsOf(here).accountId).toBe(accountId(3))
    expect(unused).toMatchObject({ category: "", direction: "outflow", accountId: accountId(1) })
    expect(run(picking, [Message.ChoseTyped()]).model).toBe(picking)
    expect(run(picking, [Message.Chose({ payeeId: unknownPayee })]).model).toBe(picking)
    expect(fieldsOf(entering("Loblaws", { ...context, budget: { ...budget, accounts: [] } })).accountId).toBe("")
  })

  it("pins and unpins, closes, and finds the icons every site still needs", () => {
    const costco = payeeNamed("Costco").id

    const done = run(picking, [
      Message.ToggledEditing(),
      Message.Pinned({ payeeId: costco }),
      Message.Unpinned({ payeeId: costco }),
      Message.FoundIcons(),
      Message.Closed(),
      Message.Back()
    ])

    expect(done.model).toMatchObject({ editing: true })
    expect(done.out.map((out) => out._tag)).toEqual(["Pin", "Unpin", "FetchIcons", "Close", "Close"])
    expect(done.out[2]).toEqual(OutMessage.FetchIcons({ domains: missingSites(budget) }))
  })

  it("leaves the payee grid as it is for what belongs to the entry form", () => {
    expect(run(picking, untouchedWhilePicking)).toEqual({ model: picking, out: [] })
  })
})

describe("a payee's icon", () => {
  it("starts from its website, or the known one for its name, or nothing", () => {
    const site = {
      ...budget,
      payees: [{ ...payeeNamed("Walmart"), icon: { _tag: "Site" as const, domain: Domain.make("walmart.com") } }]
    }

    const withSite = run(picking, [Message.EditedIcon({ payeeId: payeeNamed("Walmart").id })], {
      ...context,
      budget: site
    })

    const guessed = run(picking, [Message.EditedIcon({ payeeId: payeeNamed("Loblaws").id })])
    const none = run(picking, [Message.EditedIcon({ payeeId: payeeNamed("Corner Bakery").id })])
    const missing = run(picking, [Message.EditedIcon({ payeeId: unknownPayee })])

    expect(withSite.model).toMatchObject({ site: Form.filled("walmart.com") })
    expect(guessed.model).toMatchObject({ iconFor: payeeNamed("Loblaws").id, site: Form.filled("loblaws.ca") })
    expect(none.model).toMatchObject({ site: Form.blank })
    expect(missing.model).toMatchObject({ site: Form.blank })
  })

  it("becomes the website typed, an emoji or the default, and a website that isn't one is refused", () => {
    const corner = payeeNamed("Corner Bakery").id
    const opened = [Message.EditedIcon({ payeeId: corner })]

    const site = run(picking, [
      ...opened,
      Message.TypedSite({ text: "https://www.CornerBakery.ca/menu" }),
      Message.LeftSite(),
      Message.UsedSite()
    ])

    const bad = run(picking, [...opened, Message.TypedSite({ text: "bakery" }), Message.UsedSite()])
    const emoji = run(picking, [...opened, Message.UsedEmoji({ emoji: "🥐" })])
    const reset = run(picking, [...opened, Message.UsedDefault()])
    const closed = run(picking, [...opened, Message.ClosedIcon()])

    expect(site.out).toEqual([
      OutMessage.SetIcon({ payeeId: corner, icon: { _tag: "Site", domain: Domain.make("cornerbakery.ca") } })
    ])
    expect(site.model).toMatchObject({ iconFor: null })
    expect(bad.out).toEqual([])
    expect(bad.model).toMatchObject({ iconFor: corner, site: { _tag: "Invalid" } })
    expect(emoji.out).toEqual([
      OutMessage.SetIcon({ payeeId: corner, icon: { _tag: "Emoji", emoji: Emoji.make("🥐") } })
    ])
    expect(reset.out).toEqual([OutMessage.SetIcon({ payeeId: corner, icon: null })])
    expect(closed.model).toEqual(picking)
  })

  it("is needed for sites guessed or chosen that aren't kept yet, never for an emoji", () => {
    const kept = {
      ...budget,
      siteIcons: [{ domain: Domain.make("costco.ca"), image: SiteImage.make("data:image/png;base64,AAAA") }]
    }

    const chosen = {
      ...budget,
      siteIcons: [],
      payees: [
        { ...payeeNamed("Corner Bakery"), icon: { _tag: "Site" as const, domain: Domain.make("cornerbakery.ca") } },
        payeeNamed("Landlord Properties")
      ]
    }

    expect(missingSites(kept)).toContain("loblaws.ca")
    expect(missingSites(kept)).not.toContain("costco.ca")
    expect(missingSites(chosen)).toEqual(["cornerbakery.ca"])
  })
})

describe("entering the amount", () => {
  it("keeps only money characters, and changes direction, account, date, memo and cleared", () => {
    const filled = run(entering("Loblaws"), [
      Message.TypedAmount({ text: "a12.5x0" }),
      Message.ChoseDirection({ direction: "inflow" }),
      Message.ChoseAccount({ accountId: accountId(3) }),
      Message.TypedDate({ text: "2026-02-10" }),
      Message.TypedMemo({ text: "refund" }),
      Message.ToggledCleared()
    ]).model

    expect(fieldsOf(filled)).toMatchObject({
      amount: "12.50",
      direction: "inflow",
      accountId: accountId(3),
      date: "2026-02-10",
      memo: "refund",
      cleared: false
    })
  })

  it("picks a category from the list, the first match, or closes without one", () => {
    const start = entering("Corner Bakery")

    const listed = run(start, [
      Message.OpenedCategories(),
      Message.SearchedCategories({ text: "zz" }),
      Message.ChoseCategory({ key: "ready" })
    ])

    const first = run(start, [
      Message.OpenedCategories(),
      Message.SearchedCategories({ text: "groc" }),
      Message.ChoseFirstCategory({ orClose: false })
    ])

    const nothing = run(start, [Message.OpenedCategories(), Message.ChoseFirstCategory({ orClose: true })])

    const unmatched = run(start, [
      Message.OpenedCategories(),
      Message.SearchedCategories({ text: "zz" }),
      Message.ChoseFirstCategory({ orClose: false })
    ])

    const left = run(start, [
      Message.OpenedCategories(),
      Message.SearchedCategories({ text: "zz" }),
      Message.ChoseFirstCategory({ orClose: true })
    ])

    const shut = run(start, [Message.OpenedCategories(), Message.ClosedCategories()])
    const unopened = run(start, [Message.ChoseFirstCategory({ orClose: true })])

    expect(fieldsOf(listed.model)).toMatchObject({ category: "ready", choosing: null })
    expect(fieldsOf(first.model)).toMatchObject({ category: `category:${categoryId(5)}`, choosing: null })
    expect(fieldsOf(nothing.model)).toMatchObject({ category: "", choosing: null })
    expect(fieldsOf(unopened.model)).toMatchObject({ category: "", choosing: null })
    expect(fieldsOf(unmatched.model)).toMatchObject({ category: "", choosing: "zz" })
    expect(fieldsOf(left.model)).toMatchObject({ category: "", choosing: null })
    expect(fieldsOf(shut.model).choosing).toBeNull()
  })

  it("says what's missing, in order, and records spending as money out and income as money in", () => {
    const start = entering("Corner Bakery")
    const noAmount = run(start, [Message.Saved()])
    const noCategory = run(start, [Message.TypedAmount({ text: "8" }), Message.Saved()])

    const badCategory = run(start, [
      Message.TypedAmount({ text: "8" }),
      Message.ChoseCategory({ key: "category:nope" }),
      Message.Saved()
    ])

    const noAccount = run(start, [
      Message.TypedAmount({ text: "8" }),
      Message.ChoseCategory({ key: "ready" }),
      Message.ChoseAccount({ accountId: "" }),
      Message.Saved()
    ])

    const noDate = run(start, [
      Message.TypedAmount({ text: "8" }),
      Message.ChoseCategory({ key: "ready" }),
      Message.TypedDate({ text: "" }),
      Message.Saved()
    ])

    const spent = run(entering("Loblaws"), [
      Message.TypedAmount({ text: "86.42" }),
      Message.TypedMemo({ text: " weekly " }),
      Message.Saved()
    ])

    const received = run(entering("ACME Corp"), [Message.TypedAmount({ text: "1,250" }), Message.Saved()])

    expect(
      [noAmount, noCategory, badCategory, noAccount, noDate].map((result) => fieldsOf(result.model).error)
    ).toEqual([
      "Enter an amount like 12.50",
      "Choose a category",
      "Choose a category",
      "Choose an account",
      "Choose a date"
    ])
    expect(spent.out).toEqual([
      OutMessage.Record({
        accountId: accountId(1),
        date: Day.make(budget.today),
        payee: "Loblaws",
        placement: { _tag: "Category", categoryId: categoryId(5) },
        memo: "weekly",
        amount: milliunits(-86420),
        cleared: true
      })
    ])
    expect(received.out[0]).toMatchObject({ amount: 1_250_000, placement: { _tag: "ReadyToAssign" } })
  })

  it("stays open while the entry is saving, then closes once it lands or reopens for another try if it fails", () => {
    const sending = run(entering("Loblaws"), [Message.TypedAmount({ text: "8" }), Message.Saved()])

    expect(fieldsOf(sending.model).saving).toBe(true)
    expect(run(sending.model, [Message.Saved()]).out).toEqual([])
    expect(run(sending.model, [Message.SaveLanded()]).out).toEqual([OutMessage.Close()])
    expect(fieldsOf(run(sending.model, [Message.SaveFailed()]).model).saving).toBe(false)
    expect(run(entering("Loblaws"), [Message.SaveLanded()]).out).toEqual([])
  })

  it("goes back to the payees or closes, and ignores what belongs to the grid", () => {
    const start = entering("Loblaws")

    expect(run(start, [Message.Back()]).model).toEqual(picking)
    expect(run(start, [Message.Closed()]).out).toEqual([OutMessage.Close()])
    expect(run(start, untouchedWhileEntering)).toEqual({ model: start, out: [] })
  })
})
