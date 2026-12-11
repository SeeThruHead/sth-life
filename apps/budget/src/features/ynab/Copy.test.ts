import { assert, describe, expect, it } from "@effect/vitest"
import { Effect, Schema } from "effect"
import { Account, CategoryGroup, Payee, ScheduledTransaction, Transaction } from "@sth-life/budget-contract/Budget.ts"
import type { Category, MonthDetail } from "@sth-life/budget-contract/Budget.ts"
import { commit, read, storeOf } from "@sth-life/framework/Live.ts"
import type { Event } from "@sth-life/framework/Live.ts"
import { atNow, Infrastructure } from "../../../test/support.ts"
import { UserId } from "../../kernel/Ids.ts"
import { Month } from "../../kernel/Month.ts"
import { copyPlan, nameId, targetOf } from "./Copy.ts"
import type { YnabPlan } from "../../domains/ynab/Plan.ts"
import { ownStore } from "@sth-life/kernel/Ids.ts"

const november = Month.make("2026-11")

const category = (id: string, name: string, extra: Partial<Category> = {}): Category => ({
  id,
  category_group_id: "g",
  name,
  hidden: false,
  deleted: false,
  budgeted: 0,
  balance: 0,
  goal_type: null,
  goal_target: null,
  goal_cadence: null,
  goal_cadence_frequency: null,
  goal_day: null,
  goal_target_month: null,
  ...extra
})

const group = (id: string, name: string, categories: ReadonlyArray<Category>, extra: Partial<CategoryGroup> = {}) => ({
  id,
  name,
  hidden: false,
  deleted: false,
  categories,
  ...extra
})

const account = (id: string, name: string, extra: Partial<Account> = {}): Account => ({
  id,
  name,
  type: "checking",
  on_budget: true,
  closed: false,
  deleted: false,
  balance: 0,
  cleared_balance: 0,
  ...extra
})

const spent = (id: string, extra: Partial<Transaction> = {}): Transaction => ({
  id,
  date: "2026-11-03",
  amount: -25000,
  memo: null,
  account_id: "chequing",
  payee_id: "corner-store",
  payee_name: "Corner store",
  category_id: "groceries",
  transfer_account_id: null,
  transfer_transaction_id: null,
  cleared: "cleared",
  approved: true,
  flag_color: null,
  deleted: false,
  subtransactions: [],
  ...extra
})

const payee = (id: string, name: string, extra: Partial<Payee> = {}): Payee => ({
  id,
  name,
  transfer_account_id: null,
  deleted: false,
  ...extra
})

const monthDetail = (month: string, categories: MonthDetail["categories"]): MonthDetail => ({
  month,
  to_be_budgeted: 0,
  categories
})

const scheduled = (id: string, extra: Partial<ScheduledTransaction> = {}): ScheduledTransaction => ({
  id,
  date_first: "2026-10-15",
  date_next: "2026-11-15",
  frequency: "monthly",
  amount: -1200000,
  memo: "Rent",
  account_id: "chequing",
  payee_id: "landlord",
  payee_name: "Landlord",
  category_id: "rent",
  category_name: "Rent",
  deleted: false,
  ...extra
})

const plan: YnabPlan = {
  planName: "Household",
  accounts: [
    account("chequing", "Chequing", { balance: 1475000, cleared_balance: 1500000, note: "Main account" }),
    account("savings", "Savings", { type: "savings", balance: 3000000, cleared_balance: 3000000 }),
    account("house", "House", { type: "otherAsset", on_budget: false, balance: 50000000, cleared_balance: 50000000 }),
    account("old", "Old card", { type: "creditCard", closed: true }),
    account("gone", "Gone", { deleted: true })
  ],
  groups: [
    group("internal", "Internal Master Category", [
      category("inflow", "Inflow: Ready to Assign"),
      category("uncategorized", "Uncategorized")
    ]),
    group("bills", "Bills", [
      category("rent", "Rent", {
        goal_type: "NEED",
        goal_target: 1200000,
        goal_cadence: 1,
        goal_day: 1,
        goal_needs_whole_amount: true,
        note: "Due on the 1st"
      }),
      category("old-bill", "Old bill", { deleted: true })
    ]),
    group("everyday", "Everyday", [category("groceries", "Groceries"), category("fun", "Fun", { hidden: true })]),
    group("archived", "Archived", [], { hidden: true }),
    group("removed", "Removed", [], { deleted: true }),
    group("cards", "Credit Card Payments", [])
  ],
  payees: [
    payee("start", "Starting Balance"),
    payee("corner-store", "Corner store"),
    payee("landlord", "Landlord"),
    payee("to-savings", "Transfer : Savings", { transfer_account_id: "savings" }),
    payee("deleted-payee", "Nobody", { deleted: true })
  ],
  months: [
    monthDetail("2026-10-01", [{ id: "rent", name: "Rent", budgeted: 1, activity: 1, balance: 1, deleted: false }]),
    monthDetail("2026-11-01", [
      { id: "rent", name: "Rent", budgeted: 1200000, activity: 0, balance: 1300000, deleted: false },
      { id: "groceries", name: "Groceries", budgeted: 400000, activity: -25000, balance: 375000, deleted: false },
      { id: "fun", name: "Fun", budgeted: 0, activity: 0, balance: 0, deleted: false },
      { id: "inflow", name: "Inflow: Ready to Assign", budgeted: 0, activity: 0, balance: 0, deleted: false }
    ]),
    monthDetail("2026-12-01", [
      { id: "rent", name: "Rent", budgeted: 1200000, activity: 0, balance: 2500000, deleted: false }
    ])
  ],
  transactions: [
    spent("groceries-run"),
    spent("pay", { amount: 2000000, category_id: "inflow", payee_id: "employer", cleared: "uncleared" }),
    spent("split", {
      amount: -30000,
      category_id: null,
      flag_color: "red",
      memo: "Split",
      cleared: "reconciled",
      subtransactions: [
        { id: "s1", transaction_id: "split", amount: -20000, memo: "Food", category_id: "groceries", deleted: false },
        { id: "s2", transaction_id: "split", amount: -10000, memo: null, category_id: null, deleted: false }
      ]
    }),
    spent("to-savings-out", {
      amount: -100000,
      category_id: null,
      payee_id: "to-savings",
      transfer_account_id: "savings",
      transfer_transaction_id: "to-savings-in"
    }),
    spent("to-savings-in", {
      account_id: "savings",
      amount: 100000,
      category_id: null,
      payee_id: "to-chequing",
      transfer_account_id: "chequing",
      transfer_transaction_id: "to-savings-out",
      cleared: "uncleared",
      flag_color: "blue"
    }),
    spent("house-value", { account_id: "house", amount: 500000, category_id: null, payee_id: null }),
    spent("unknown-category", { category_id: "old-bill" }),
    spent("lonely-transfer", { transfer_account_id: "savings", transfer_transaction_id: "missing" }),
    spent("october", { date: "2026-10-30" }),
    spent("deleted", { deleted: true }),
    spent("elsewhere", { account_id: "gone" })
  ],
  scheduled: [
    scheduled("rent-due"),
    scheduled("twice", { frequency: "twiceAMonth", date_first: "2026-10-20", category_id: "groceries" }),
    scheduled("transfer", { frequency: "weekly", transfer_account_id: "savings", category_id: null }),
    scheduled("odd", { frequency: "everyDayForever" }),
    scheduled("deleted", { deleted: true })
  ]
}

type Named = { readonly name: string; readonly args: unknown }

const named = (events: ReadonlyArray<Event>): ReadonlyArray<Named> =>
  events.map((event) => ({ name: event.name, args: event.args }))

const ofName = (events: ReadonlyArray<Event>, name: string) =>
  named(events)
    .filter((event) => event.name === name)
    .map((event) => event.args)

const recordedFor = (events: ReadonlyArray<Event>, externalId: string) =>
  ofName(events, "v1.TransactionRecorded")
    .map((args) => Schema.decodeUnknownSync(Schema.Struct({ transaction: Schema.Unknown }))(args).transaction)
    .find((transaction) => JSON.stringify(transaction).includes(`"externalId":"${externalId}"`))

const accountId = (ynabId: string) => nameId(`account:${ynabId}`)
const categoryId = (ynabId: string) => nameId(`category:${ynabId}`)

describe("copying a YNAB plan into Budget", () => {
  it("names every copied thing with a UUIDv7 made from its YNAB id, the same every time", () => {
    expect(nameId("account:chequing")).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/)
    expect(nameId("account:chequing")).toBe(nameId("account:chequing"))
    expect(nameId("account:chequing")).not.toBe(nameId("account:savings"))
  })

  it("starts the budget the month before the copy, opens every account YNAB still has, and skips YNAB's internal groups", () => {
    const { events } = copyPlan(plan, november, new Map())

    expect(ofName(events, "v1.BudgetCreated")).toEqual([{ name: "Household", currency: "CAD", firstMonth: "2026-10" }])
    expect(ofName(events, "v1.AccountOpened")).toEqual([
      { id: accountId("chequing"), name: "Chequing", kind: "checking", onBudget: true, position: 1 },
      { id: accountId("savings"), name: "Savings", kind: "savings", onBudget: true, position: 2 },
      { id: accountId("house"), name: "House", kind: "other", onBudget: false, position: 3 },
      { id: accountId("old"), name: "Old card", kind: "credit_card", onBudget: true, position: 4 }
    ])
    expect(ofName(events, "v1.AccountNoted")).toEqual([{ id: accountId("chequing"), note: "Main account" }])
    expect(ofName(events, "v1.AccountClosed")).toEqual([{ id: accountId("old") }])
    expect(ofName(events, "v1.GroupAdded").map((args) => JSON.stringify(args))).toEqual([
      JSON.stringify({ id: nameId("group:bills"), name: "Bills", position: 1 }),
      JSON.stringify({ id: nameId("group:everyday"), name: "Everyday", position: 2 }),
      JSON.stringify({ id: nameId("group:archived"), name: "Archived", position: 3 })
    ])
    expect(ofName(events, "v1.GroupHidden")).toEqual([{ id: nameId("group:archived") }])
  })

  it("copies categories with their place, notes, hidden state and targets, and the payees that aren't transfers", () => {
    const { events } = copyPlan(plan, november, new Map())

    expect(ofName(events, "v1.CategoryAdded")).toEqual([
      { id: categoryId("rent"), groupId: nameId("group:bills"), name: "Rent", position: 1 },
      { id: categoryId("groceries"), groupId: nameId("group:everyday"), name: "Groceries", position: 1 },
      { id: categoryId("fun"), groupId: nameId("group:everyday"), name: "Fun", position: 2 }
    ])
    expect(ofName(events, "v1.CategoryNoted")).toEqual([{ id: categoryId("rent"), note: "Due on the 1st" }])
    expect(ofName(events, "v1.CategoryHidden")).toEqual([{ id: categoryId("fun") }])
    expect(ofName(events, "v1.TargetSet")).toEqual([
      { id: categoryId("rent"), target: { _tag: "Monthly", amount: 1200000, dueDay: 1, next: "set_aside" } }
    ])
    expect(ofName(events, "v1.PayeeAdded")).toEqual([
      { id: nameId("payee:start"), name: "Starting Balance" },
      { id: nameId("payee:corner-store"), name: "Corner store" },
      { id: nameId("payee:landlord"), name: "Landlord" }
    ])
  })

  it("carries into the first month what YNAB carries into it, and assigns what YNAB assigns from then on", () => {
    const { events } = copyPlan(plan, november, new Map())

    expect(ofName(events, "v1.MoneyAssigned")).toEqual([
      { categoryId: categoryId("rent"), month: "2026-10", amount: 100000 },
      { categoryId: categoryId("rent"), month: "2026-11", amount: 1200000 },
      { categoryId: categoryId("groceries"), month: "2026-11", amount: 400000 },
      { categoryId: categoryId("rent"), month: "2026-12", amount: 1200000 }
    ])
  })

  it("opens each account with its balance at the end of October, split into cleared and uncleared", () => {
    const { events } = copyPlan(plan, november, new Map())

    expect(recordedFor(events, "opening:chequing:cleared")).toMatchObject({
      accountId: accountId("chequing"),
      date: "2026-10-31",
      payeeId: nameId("payee:start"),
      amount: 1500000 - (-25000 - 30000 - 100000 - 25000 - 25000),
      cleared: "cleared",
      placement: { _tag: "ReadyToAssign" }
    })
    expect(recordedFor(events, "opening:chequing:uncleared")).toMatchObject({
      amount: -25000 - 2000000,
      cleared: "uncleared"
    })
    expect(recordedFor(events, "opening:savings:cleared")).toMatchObject({ amount: 3000000 })
    expect(recordedFor(events, "opening:savings:uncleared")).toMatchObject({ amount: -100000 })
    expect(recordedFor(events, "opening:house:cleared")).toMatchObject({
      amount: 50000000 - 500000,
      placement: { _tag: "None" }
    })
    expect(recordedFor(events, "opening:old:cleared")).toBeUndefined()
  })

  it("copies transactions from the start on: categories, Ready to Assign, splits, flags, cleared, and None on tracking accounts", () => {
    const { events } = copyPlan(plan, november, new Map())

    expect(recordedFor(events, "groceries-run")).toMatchObject({
      accountId: accountId("chequing"),
      date: "2026-11-03",
      payeeId: nameId("payee:corner-store"),
      amount: -25000,
      memo: "",
      flag: "none",
      cleared: "cleared",
      approved: true,
      placement: { _tag: "Category", categoryId: categoryId("groceries") }
    })
    expect(recordedFor(events, "pay")).toMatchObject({
      payeeId: null,
      cleared: "uncleared",
      placement: { _tag: "ReadyToAssign" }
    })
    expect(recordedFor(events, "split")).toMatchObject({
      flag: "red",
      memo: "Split",
      cleared: "reconciled",
      placement: {
        _tag: "Split",
        lines: [
          { to: { _tag: "Category", categoryId: categoryId("groceries") }, amount: -20000, memo: "Food" },
          { to: { _tag: "ReadyToAssign" }, amount: -10000, memo: "" }
        ]
      }
    })
    expect(recordedFor(events, "house-value")).toMatchObject({ placement: { _tag: "None" } })
    expect(recordedFor(events, "unknown-category")).toMatchObject({ placement: { _tag: "None" } })
    expect(recordedFor(events, "lonely-transfer")).toMatchObject({ amount: -25000 })
    expect(["october", "deleted", "elsewhere"].map((id) => recordedFor(events, id))).toEqual([
      undefined,
      undefined,
      undefined
    ])
  })

  it("copies a transfer once, from the side money leaves, then clears and flags each side as YNAB has it", () => {
    const { events } = copyPlan(plan, november, new Map())
    const [transfer] = ofName(events, "v1.TransferRecorded")

    expect(transfer).toMatchObject({
      date: "2026-11-03",
      amount: 100000,
      memo: "",
      out: { accountId: accountId("chequing"), placement: { _tag: "None" } },
      in: { accountId: accountId("savings"), placement: { _tag: "None" } }
    })
    expect(ofName(events, "v1.TransferRecorded")).toHaveLength(1)
    expect(JSON.stringify(ofName(events, "v1.TransactionCleared"))).toContain(
      JSON.stringify(
        Schema.decodeUnknownSync(Schema.Struct({ out: Schema.Struct({ id: Schema.String }) }))(transfer).out.id
      )
    )
    expect(ofName(events, "v1.TransactionFlagged")).toEqual([
      {
        ids: [Schema.decodeUnknownSync(Schema.Struct({ in: Schema.Struct({ id: Schema.String }) }))(transfer).in.id],
        flag: "blue"
      }
    ])
  })

  it("copies scheduled transactions YNAB can repeat in a way Budget knows, from their next date", () => {
    const { events } = copyPlan(plan, november, new Map())
    const schedules = ofName(events, "v1.ScheduleSaved")

    expect(schedules).toEqual([
      {
        schedule: {
          id: nameId("schedule:rent-due"),
          accountId: accountId("chequing"),
          payeeId: nameId("payee:landlord"),
          amount: -1200000,
          memo: "Rent",
          flag: "none",
          placement: { _tag: "Category", categoryId: categoryId("rent") },
          repeat: { _tag: "Months", every: 1 },
          start: "2026-11-15",
          ends: null
        }
      },
      expect.objectContaining({
        schedule: expect.objectContaining({ repeat: { _tag: "TwiceAMonth", first: 5, second: 20 } })
      }),
      expect.objectContaining({
        schedule: expect.objectContaining({ placement: { _tag: "None" }, repeat: { _tag: "Weeks", every: 1 } })
      })
    ])
  })

  it("changes nothing when YNAB hasn't changed since the last copy", () => {
    const first = copyPlan(plan, november, new Map())

    expect(copyPlan(plan, november, first.written).events).toEqual([])
  })

  it("follows YNAB's changes: renames, moves, notes, hidden, closed, targets, amounts, and whatever YNAB removed", () => {
    const first = copyPlan(plan, november, new Map())

    const changed: YnabPlan = {
      ...plan,
      planName: "Our household",
      accounts: [
        account("chequing", "Everyday chequing", { balance: 1475000, cleared_balance: 1500000 }),
        account("savings", "Savings", { type: "savings", balance: 3000000, cleared_balance: 3000000, closed: true }),
        account("old", "Old card", { type: "creditCard" }),
        account("house", "House", {
          type: "otherAsset",
          on_budget: false,
          balance: 50000000,
          cleared_balance: 50000000
        })
      ],
      groups: [
        group("everyday", "Day to day", [
          category("groceries", "Food"),
          category("fun", "Fun"),
          category("rent", "Rent", { goal_type: "TB", goal_target: 5000000 })
        ]),
        group("bills", "Bills", [], { hidden: true })
      ],
      payees: [payee("start", "Starting Balance"), payee("corner-store", "The corner store")],
      months: [
        monthDetail("2026-11-01", [
          { id: "rent", name: "Rent", budgeted: 1200000, activity: 0, balance: 1300000, deleted: false },
          { id: "groceries", name: "Food", budgeted: 450000, activity: -25000, balance: 425000, deleted: false }
        ])
      ],
      transactions: plan.transactions
        .filter((transaction) => transaction.id !== "pay")
        .map((transaction) => (transaction.id === "groceries-run" ? { ...transaction, amount: -26000 } : transaction))
        .map((transaction) => (transaction.id === "to-savings-out" ? { ...transaction, memo: "Saving" } : transaction)),
      scheduled: []
    }

    const { events } = copyPlan(changed, november, first.written)
    const names = named(events).map((event) => event.name)

    expect(ofName(events, "v1.BudgetRenamed")).toEqual([{ name: "Our household" }])
    expect(ofName(events, "v1.AccountRenamed")).toEqual([{ id: accountId("chequing"), name: "Everyday chequing" }])
    expect(ofName(events, "v1.AccountNoted")).toEqual([{ id: accountId("chequing"), note: "" }])
    expect(ofName(events, "v1.AccountClosed")).toEqual([{ id: accountId("savings") }])
    expect(ofName(events, "v1.AccountReopened")).toEqual([{ id: accountId("old") }])
    expect(ofName(events, "v1.AccountMoved")).toEqual([
      { id: accountId("old"), position: 3 },
      { id: accountId("house"), position: 4 }
    ])
    expect(ofName(events, "v1.GroupRenamed")).toEqual([{ id: nameId("group:everyday"), name: "Day to day" }])
    expect(ofName(events, "v1.GroupMoved")).toEqual([
      { id: nameId("group:everyday"), position: 1 },
      { id: nameId("group:bills"), position: 2 }
    ])
    expect(ofName(events, "v1.GroupHidden")).toEqual([{ id: nameId("group:bills") }])
    expect(ofName(events, "v1.GroupShown")).toEqual([])
    expect(ofName(events, "v1.CategoryRenamed")).toEqual([{ id: categoryId("groceries"), name: "Food" }])
    expect(ofName(events, "v1.CategoryShown")).toEqual([{ id: categoryId("fun") }])
    expect(ofName(events, "v1.CategoryMoved")).toEqual([
      { id: categoryId("rent"), groupId: nameId("group:everyday"), position: 3 }
    ])
    expect(ofName(events, "v1.CategoryNoted")).toEqual([{ id: categoryId("rent"), note: "" }])
    expect(ofName(events, "v1.TargetSet")).toEqual([
      { id: categoryId("rent"), target: { _tag: "Custom", amount: 5000000, behavior: "balance" } }
    ])
    expect(ofName(events, "v1.PayeeRenamed")).toEqual([{ id: nameId("payee:corner-store"), name: "The corner store" }])
    expect(ofName(events, "v1.MoneyAssigned")).toEqual([
      { categoryId: categoryId("groceries"), month: "2026-11", amount: 450000 },
      { categoryId: categoryId("rent"), month: "2026-12", amount: 0 }
    ])
    expect(names.filter((name) => name === "v1.TransactionDeleted").length).toBe(5)
    expect(recordedFor(events, "opening:chequing:cleared")).toMatchObject({ amount: 1500000 + 206000 })
    expect(recordedFor(events, "groceries-run")).toMatchObject({ amount: -26000 })
    expect(recordedFor(events, "opening:chequing:uncleared")).toMatchObject({ amount: -25000 })
    expect(ofName(events, "v1.TransferRecorded")).toEqual([expect.objectContaining({ memo: "Saving" })])
    expect(ofName(events, "v1.ScheduleRemoved").length).toBe(3)
  })

  it("hides a category or group YNAB removed and closes a removed account, once", () => {
    const first = copyPlan(plan, november, new Map())
    const emptied: YnabPlan = { ...plan, accounts: [], groups: [], payees: [], months: [], transactions: [] }
    const { events } = copyPlan(emptied, november, first.written)

    expect(ofName(events, "v1.CategoryHidden")).toEqual([{ id: categoryId("rent") }, { id: categoryId("groceries") }])
    expect(ofName(events, "v1.GroupHidden")).toEqual([{ id: nameId("group:bills") }, { id: nameId("group:everyday") }])
    expect(ofName(events, "v1.AccountClosed")).toEqual([
      { id: accountId("chequing") },
      { id: accountId("savings") },
      { id: accountId("house") }
    ])
  })
})

const bare = ({ cleared: _cleared, approved: _approved, ...rest }: Transaction): Transaction => rest

describe("copying what older or odd YNAB data looks like", () => {
  const odd: YnabPlan = {
    planName: " ",
    accounts: [{ id: "cash", name: "", type: "cash", on_budget: true, closed: false, deleted: false, balance: 10000 }],
    groups: [group("g", "Spending", [category("food", "")])],
    payees: [],
    months: [],
    transactions: [
      bare(spent("old-style", { account_id: "cash", payee_id: null, category_id: "food" })),
      spent("zero-a", {
        account_id: "cash",
        amount: 0,
        category_id: null,
        transfer_account_id: "cash",
        transfer_transaction_id: "zero-b"
      }),
      bare(
        spent("zero-b", {
          account_id: "cash",
          amount: 0,
          category_id: null,
          transfer_account_id: "cash",
          transfer_transaction_id: "zero-a"
        })
      )
    ],
    scheduled: [scheduled("early", { account_id: "cash", frequency: "twiceAMonth", date_first: "2026-10-05" })]
  }

  it("names the nameless, treats missing cleared and approved as YNAB's defaults, and opens without a Starting Balance payee", () => {
    const { events } = copyPlan(odd, november, new Map())

    expect(ofName(events, "v1.BudgetCreated")).toEqual([{ name: "Budget", currency: "CAD", firstMonth: "2026-10" }])
    expect(ofName(events, "v1.AccountOpened")).toEqual([
      { id: accountId("cash"), name: "Account", kind: "cash", onBudget: true, position: 1 }
    ])
    expect(ofName(events, "v1.CategoryAdded")).toEqual([
      { id: categoryId("food"), groupId: nameId("group:g"), name: "Category", position: 1 }
    ])
    expect(recordedFor(events, "old-style")).toMatchObject({ cleared: "uncleared", approved: true })
    expect(recordedFor(events, "opening:cash:cleared")).toMatchObject({ payeeId: null, amount: 10000 })
    expect(recordedFor(events, "opening:cash:uncleared")).toMatchObject({ amount: 25000 })
    expect(ofName(events, "v1.TransferRecorded")).toEqual([expect.objectContaining({ amount: 0 })])
    expect(ofName(events, "v1.ScheduleSaved")).toEqual([
      expect.objectContaining({
        schedule: expect.objectContaining({ repeat: { _tag: "TwiceAMonth", first: 5, second: 20 } })
      })
    ])
  })

  it("shows what YNAB shows again, hides what it hides, drops a removed target and saves a changed schedule", () => {
    const first = copyPlan(plan, november, new Map())

    const changed: YnabPlan = {
      ...plan,
      groups: plan.groups.map((each) =>
        each.id === "archived"
          ? { ...each, hidden: false }
          : {
              ...each,
              categories: each.categories.map((entry) =>
                entry.id === "rent" ? { ...entry, goal_type: null } : { ...entry, hidden: entry.id === "groceries" }
              )
            }
      ),
      scheduled: plan.scheduled.map((each) => (each.id === "rent-due" ? { ...each, amount: -1300000 } : each))
    }

    const { events } = copyPlan(changed, november, first.written)

    expect(ofName(events, "v1.GroupShown")).toEqual([{ id: nameId("group:archived") }])
    expect(ofName(events, "v1.CategoryHidden")).toEqual([{ id: categoryId("groceries") }])
    expect(ofName(events, "v1.TargetRemoved")).toEqual([{ id: categoryId("rent") }])
    expect(ofName(events, "v1.ScheduleSaved")).toEqual([
      expect.objectContaining({ schedule: expect.objectContaining({ amount: -1300000 }) })
    ])
  })
})

describe("snoozed targets", () => {
  it("snoozes a target for the month YNAB snoozed it in, wakes it when YNAB does, and leaves an unchanged snooze alone", () => {
    const snoozing = (at: string | null): YnabPlan => ({
      ...plan,
      groups: plan.groups.map((each) => ({
        ...each,
        categories: each.categories.map((entry) => (entry.id === "rent" ? { ...entry, goal_snoozed_at: at } : entry))
      }))
    })

    const snoozed = copyPlan(snoozing("2026-11-02T07:50:00.000Z"), november, new Map())
    const again = copyPlan(snoozing("2026-11-02T07:50:00.000Z"), november, snoozed.written)
    const woken = copyPlan(snoozing(null), november, snoozed.written)
    const before = copyPlan(plan, november, new Map())
    const older = new Map([...before.written].map(([key, json]) => [key, json.replace(',"snoozed":null', "")]))
    const later = copyPlan(snoozing("2026-11-02T07:50:00.000Z"), november, older)

    expect(ofName(snoozed.events, "v1.TargetSnoozed")).toEqual([{ id: categoryId("rent"), month: "2026-11" }])
    expect(ofName(again.events, "v1.TargetSnoozed")).toEqual([])
    expect(ofName(woken.events, "v1.TargetWoken")).toEqual([{ id: categoryId("rent") }])
    expect(ofName(later.events, "v1.TargetSnoozed")).toEqual([{ id: categoryId("rent"), month: "2026-11" }])
  })
})

const goal = (extra: Partial<Category>) => targetOf(category("c", "C", { goal_target: 120000, ...extra }))

describe("YNAB targets in Budget's terms", () => {
  it("reads each kind of YNAB target", () => {
    expect([
      goal({}),
      goal({ goal_type: "NEED", goal_cadence: 1, goal_needs_whole_amount: false }),
      goal({ goal_type: "NEED", goal_cadence: 2, goal_day: 3 }),
      goal({ goal_type: "NEED", goal_cadence: 2 }),
      goal({ goal_type: "NEED", goal_cadence: 13, goal_target_month: "2027-03-01" }),
      goal({ goal_type: "NEED", goal_cadence: 0, goal_target_date: "2027-01-15" }),
      goal({ goal_type: "NEED", goal_cadence: 0, goal_target_month: "March" }),
      goal({ goal_type: "NEED", goal_cadence: 0 }),
      goal({ goal_type: "TBD" }),
      goal({ goal_type: "MF", goal_target: null }),
      goal({ goal_type: "DEBT" })
    ]).toEqual([
      null,
      { _tag: "Monthly", amount: 120000, dueDay: 0, next: "refill" },
      { _tag: "Weekly", amount: 120000, weekday: 3, next: "set_aside" },
      { _tag: "Weekly", amount: 120000, weekday: 0, next: "set_aside" },
      { _tag: "Yearly", amount: 120000, date: "2027-03-01", next: "set_aside" },
      { _tag: "Yearly", amount: 120000, date: "2027-01-15", next: "set_aside" },
      { _tag: "Custom", amount: 120000, behavior: "set_aside" },
      { _tag: "Custom", amount: 120000, behavior: "set_aside" },
      { _tag: "Custom", amount: 120000, behavior: "balance" },
      { _tag: "Monthly", amount: 0, dueDay: 0, next: "set_aside" },
      null
    ])
  })
})

const fixture = (name: string) =>
  Bun.file(new URL(`../../../../../packages/ynab/fixtures/${name}.json`, import.meta.url)).json()

const Fixtures = Schema.Struct({
  accounts: Schema.Struct({ data: Schema.Struct({ accounts: Schema.Array(Account) }) }),
  categories: Schema.Struct({ data: Schema.Struct({ category_groups: Schema.Array(CategoryGroup) }) }),
  payees: Schema.Struct({ data: Schema.Struct({ payees: Schema.Array(Payee) }) }),
  transactions: Schema.Struct({ data: Schema.Struct({ transactions: Schema.Array(Transaction) }) }),
  scheduled: Schema.Struct({ data: Schema.Struct({ scheduled_transactions: Schema.Array(ScheduledTransaction) }) })
})

const userId = UserId.make("01900000-0000-7000-8000-0000000000aa")

const Balance = Schema.Struct({ account_id: Schema.String, working: Schema.Int, cleared: Schema.Int })

describe("copying the captured YNAB plan", () => {
  it.effect(
    "every event lands in a real store, and each account ends at YNAB's balance",
    () =>
      Effect.gen(function* () {
        yield* atNow

        const loaded = yield* Effect.promise(async () => ({
          accounts: await fixture("accounts"),
          categories: await fixture("categories"),
          payees: await fixture("payees"),
          transactions: await fixture("transactions"),
          scheduled: await fixture("scheduled_transactions")
        }))

        const files = yield* Schema.decodeEffect(Fixtures)(loaded)

        const captured: YnabPlan = {
          planName: "Captured",
          accounts: files.accounts.data.accounts,
          groups: files.categories.data.category_groups,
          payees: files.payees.data.payees,
          months: [],
          transactions: files.transactions.data.transactions,
          scheduled: files.scheduled.data.scheduled_transactions
        }

        const start = Month.make("2026-09")
        const copied = copyPlan(captured, start, new Map())
        const store = yield* storeOf(ownStore(userId))
        yield* commit(store, ...copied.events)
        yield* commit(store, ...copyPlan(captured, start, new Map()).events)

        const rows = yield* read(
          store,
          "SELECT account_id, working, cleared FROM transactions_account_months a WHERE month = (SELECT max(month) FROM transactions_account_months b WHERE b.account_id = a.account_id)",
          {},
          Schema.Array(Balance)
        )

        const live = captured.accounts.filter((each) => !each.deleted && each.balance !== 0)

        assert.deepStrictEqual(
          live.map((each) => ({ id: accountId(each.id), working: each.balance, cleared: each.cleared_balance })),
          live.map((each) => {
            const row = rows.find((found) => found.account_id === accountId(each.id))

            return { id: accountId(each.id), working: row?.working, cleared: row?.cleared }
          })
        )
        assert.deepStrictEqual(copyPlan(captured, start, copied.written).events, [])
      }).pipe(Effect.provide(Infrastructure)),
    { timeout: 90_000 }
  )
})
