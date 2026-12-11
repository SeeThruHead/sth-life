import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { Day } from "@sth-life/kernel/Day.ts"
import { asActor, at, atNow, signedIn, TestServices } from "../../../test/support.ts"
import { AccountId, PayeeId, ScheduledTransactionId, TransactionId } from "../../kernel/Ids.ts"
import { Every } from "../../domains/transactions/Schedule.ts"
import { dollars } from "../../kernel/Money.ts"
import { AccountName } from "../../domains/configuration/Account.ts"
import { BudgetName } from "../../domains/configuration/Budget.ts"
import { CategoryName, GroupName } from "../../domains/configuration/Category.ts"
import { Memo, Payee, PayeeExists, ReconcileMismatch } from "../../domains/transactions/Transaction.ts"
import { TransferAmount } from "../../domains/transactions/Ledger.ts"
import * as Configuration from "../configuration/handlers.ts"
import { budgetView } from "./overview.ts"
import { Month } from "../../kernel/Month.ts"
import { Option } from "effect"
import * as Transactions from "./handlers.ts"
import { editEntry, recordEntry, scheduleEntry, transferEntry } from "./steps.ts"
import { enterEveryBudget } from "./entering.ts"
import { firstBudget } from "../../domains/budgets/List.ts"
import { Ynab } from "../../domains/ynab/Ynab.ts"
import { EventSequenceNumber } from "@livestore/common/schema"
import { EventLog } from "@sth-life/framework/EventLog.ts"
import { StoreId } from "@sth-life/kernel/Ids.ts"

const day = Day.make
const missingAccount = AccountId.make("01900000-0000-7000-8000-0000000000a1")
const missingPayee = PayeeId.make("01900000-0000-7000-8000-0000000000a2")
const missingTransaction = TransactionId.make("01900000-0000-7000-8000-0000000000a3")

describe("payee actions", () => {
  it.effect("an agent adds payees, gets the same one back for a near-duplicate name, renames one and searches", () =>
    Effect.gen(function* () {
      yield* atNow
      const user = yield* signedIn
      const run = asActor(user)

      const costco = yield* Transactions.addPayee.run({ name: Payee.make("Costco") }).pipe(run)
      const again = yield* Transactions.addPayee.run({ name: Payee.make("COSTCO #1234") }).pipe(run)
      assert.deepStrictEqual(again, costco)
      const landlord = yield* Transactions.addPayee.run({ name: Payee.make("Landlord") }).pipe(run)

      const renamed = yield* Transactions.renamePayee
        .run({ payeeId: landlord.id, name: Payee.make("Apartment rent") })
        .pipe(run)

      assert.deepStrictEqual(renamed, { id: landlord.id, name: "Apartment rent" })

      assert.deepStrictEqual(
        (yield* Transactions.listPayees.run({}).pipe(run)).map((payee) => payee.name),
        ["Apartment rent", "Costco"]
      )
      assert.deepStrictEqual(
        (yield* Transactions.listPayees.run({ search: " cost " }).pipe(run)).map((payee) => payee.id),
        [costco.id]
      )

      const clash = yield* Transactions.renamePayee
        .run({ payeeId: landlord.id, name: Payee.make("COSTCO") })
        .pipe(run, Effect.flip)

      assert.deepStrictEqual(clash, new PayeeExists({ payeeId: costco.id }))

      const same = yield* Transactions.renamePayee
        .run({ payeeId: costco.id, name: Payee.make("Costco Wholesale") })
        .pipe(run)

      assert.strictEqual(same.name, "Costco Wholesale")

      const missing = yield* Transactions.renamePayee
        .run({ payeeId: missingPayee, name: Payee.make("Nobody") })
        .pipe(run, Effect.flip)

      assert.strictEqual(missing._tag, "PayeeNotFound")
    }).pipe(Effect.provide(TestServices))
  )
})

const withBudget = Effect.gen(function* () {
  yield* atNow
  const user = yield* signedIn
  const run = asActor(user)
  yield* Configuration.createBudget.run({ name: BudgetName.make("Home") }).pipe(run)

  const chequing = yield* Configuration.openAccount
    .run({ name: AccountName.make("Chequing"), kind: "checking", onBudget: true })
    .pipe(run)

  const visa = yield* Configuration.openAccount
    .run({ name: AccountName.make("Visa"), kind: "credit_card", onBudget: true })
    .pipe(run)

  const rrsp = yield* Configuration.openAccount
    .run({ name: AccountName.make("RRSP"), kind: "other", onBudget: false })
    .pipe(run)

  const bills = yield* Configuration.addGroup.run({ name: GroupName.make("Bills") }).pipe(run)

  const groceries = yield* Configuration.addCategory
    .run({ groupId: bills.id, name: CategoryName.make("Groceries") })
    .pipe(run)

  const home = yield* Configuration.addCategory.run({ groupId: bills.id, name: CategoryName.make("Home") }).pipe(run)
  const costco = yield* Transactions.addPayee.run({ name: Payee.make("Costco") }).pipe(run)

  return { run, chequing, visa, rrsp, groceries, home, costco }
})

describe("transaction actions", () => {
  it.effect("an agent records spending, income and a split, lists them by account and date, and deletes one", () =>
    Effect.gen(function* () {
      const { run, chequing, visa, groceries, home, costco } = yield* withBudget

      const shop = yield* Transactions.recordTransaction
        .run({
          accountId: visa.id,
          date: day("2026-10-12"),
          amount: dollars(-150),
          placement: {
            _tag: "Split",
            lines: [
              { to: { _tag: "Category", categoryId: groceries.id }, amount: dollars(-100), memo: Memo.make("") },
              { to: { _tag: "Category", categoryId: home.id }, amount: dollars(-50), memo: Memo.make("towels") }
            ]
          },
          payeeId: costco.id,
          memo: Memo.make("weekly shop")
        })
        .pipe(run)

      assert.deepInclude(shop, {
        accountId: visa.id,
        payeeId: costco.id,
        amount: dollars(-150),
        memo: Memo.make("weekly shop"),
        flag: "none",
        cleared: "cleared",
        approved: true,
        externalId: null
      })

      const pay = yield* Transactions.recordTransaction
        .run({
          accountId: chequing.id,
          date: day("2026-10-15"),
          amount: dollars(3000),
          placement: { _tag: "ReadyToAssign" },
          cleared: true
        })
        .pipe(run)

      assert.deepInclude(pay, { payeeId: null, memo: Memo.make(""), cleared: "cleared" })

      const coffee = yield* Transactions.recordTransaction
        .run({
          accountId: chequing.id,
          date: day("2026-10-20"),
          amount: dollars(-5),
          placement: { _tag: "Category", categoryId: groceries.id }
        })
        .pipe(run)

      assert.deepStrictEqual(
        (yield* Transactions.listTransactions.run({}).pipe(run)).map((entry) => entry.id),
        [shop.id, pay.id, coffee.id]
      )
      const visaTransactions = yield* Transactions.listTransactions.run({ accountId: visa.id }).pipe(run)
      assert.deepStrictEqual(visaTransactions, [shop])
      assert.deepStrictEqual(
        (yield* Transactions.listTransactions
          .run({ accountId: chequing.id, from: day("2026-10-16"), through: day("2026-10-31") })
          .pipe(run)).map((entry) => entry.id),
        [coffee.id]
      )

      const partly = yield* Transactions.deleteTransactions
        .run({ transactionIds: [coffee.id, missingTransaction] })
        .pipe(run, Effect.flip)

      assert.strictEqual(partly._tag, "TransactionNotFound")
      yield* Transactions.deleteTransactions.run({ transactionIds: [coffee.id] }).pipe(run)
      assert.deepStrictEqual(
        (yield* Transactions.listTransactions.run({ accountId: chequing.id }).pipe(run)).map((entry) => entry.id),
        [pay.id]
      )
    }).pipe(Effect.provide(TestServices))
  )

  it.effect(
    "a transaction is refused before the budget, in a missing or tracking account, with a missing payee or an unbalanced split",
    () =>
      Effect.gen(function* () {
        const { run, chequing, rrsp, groceries } = yield* withBudget

        const attempt = (input: Parameters<typeof Transactions.recordTransaction.run>[0]) =>
          Transactions.recordTransaction.run(input).pipe(run, Effect.flip)

        const refused = yield* Effect.all([
          attempt({
            accountId: chequing.id,
            date: day("2026-09-30"),
            amount: dollars(-5),
            placement: { _tag: "None" }
          }),
          attempt({
            accountId: missingAccount,
            date: day("2026-10-20"),
            amount: dollars(-5),
            placement: { _tag: "None" }
          }),
          attempt({
            accountId: rrsp.id,
            date: day("2026-10-20"),
            amount: dollars(-1000),
            placement: { _tag: "Category", categoryId: groceries.id }
          }),
          attempt({
            accountId: chequing.id,
            date: day("2026-10-20"),
            amount: dollars(-5),
            placement: { _tag: "None" },
            payeeId: missingPayee
          }),
          attempt({
            accountId: chequing.id,
            date: day("2026-10-20"),
            amount: dollars(-5),
            placement: {
              _tag: "Split",
              lines: [{ to: { _tag: "Category", categoryId: groceries.id }, amount: dollars(-4), memo: Memo.make("") }]
            }
          })
        ])

        assert.deepStrictEqual(
          refused.map((error) => error._tag),
          ["BeforeBudget", "AccountNotFound", "TrackedNotBudgeted", "PayeeNotFound", "SplitUnbalanced"]
        )

        const recorded = yield* Transactions.recordTransaction
          .run({ accountId: rrsp.id, date: day("2026-10-20"), amount: dollars(500), placement: { _tag: "None" } })
          .pipe(
            run,
            Effect.map((entry) => entry.accountId)
          )

        assert.deepStrictEqual(recorded, rrsp.id)
      }).pipe(Effect.provide(TestServices))
  )
})

const withCoffee = Effect.gen(function* () {
  const setup = yield* withBudget

  const coffee = yield* Transactions.recordTransaction
    .run({
      accountId: setup.chequing.id,
      date: day("2026-10-20"),
      amount: dollars(-5),
      placement: { _tag: "Category", categoryId: setup.groceries.id }
    })
    .pipe(setup.run)

  return { ...setup, coffee }
})

describe("changing transactions", () => {
  it.effect("an agent edits a transaction's amount, payee, memo and split, then clears the payee", () =>
    Effect.gen(function* () {
      const { run, chequing, groceries, home, costco, coffee } = yield* withCoffee

      const changed = yield* Transactions.editTransaction
        .run({
          transactionId: coffee.id,
          amount: dollars(-60),
          payeeId: costco.id,
          memo: Memo.make("bulk"),
          placement: {
            _tag: "Split",
            lines: [
              { to: { _tag: "Category", categoryId: groceries.id }, amount: dollars(-40), memo: Memo.make("") },
              { to: { _tag: "Category", categoryId: home.id }, amount: dollars(-20), memo: Memo.make("") }
            ]
          }
        })
        .pipe(run)

      assert.deepInclude(changed, { id: coffee.id, amount: dollars(-60), payeeId: costco.id, memo: Memo.make("bulk") })
      const chequingTransactions = yield* Transactions.listTransactions.run({ accountId: chequing.id }).pipe(run)
      assert.deepStrictEqual(chequingTransactions, [changed])
      const unpaid = yield* Transactions.editTransaction.run({ transactionId: coffee.id, payeeId: null }).pipe(run)
      assert.strictEqual(unpaid.payeeId, null)
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("an edit is refused when the transaction is missing or the result breaks a rule", () =>
    Effect.gen(function* () {
      const { run, rrsp, coffee } = yield* withCoffee

      const tracked = yield* Transactions.recordTransaction
        .run({ accountId: rrsp.id, date: day("2026-10-20"), amount: dollars(100), placement: { _tag: "None" } })
        .pipe(run)

      const refused = yield* Effect.all([
        Transactions.editTransaction
          .run({ transactionId: missingTransaction, amount: dollars(-1) })
          .pipe(run, Effect.flip),
        Transactions.editTransaction
          .run({
            transactionId: coffee.id,
            placement: {
              _tag: "Split",
              lines: [{ to: { _tag: "ReadyToAssign" }, amount: dollars(-4), memo: Memo.make("") }]
            }
          })
          .pipe(run, Effect.flip),
        Transactions.editTransaction.run({ transactionId: coffee.id, date: day("2026-09-01") }).pipe(run, Effect.flip),
        Transactions.editTransaction.run({ transactionId: coffee.id, payeeId: missingPayee }).pipe(run, Effect.flip),
        Transactions.editTransaction
          .run({ transactionId: tracked.id, placement: { _tag: "ReadyToAssign" } })
          .pipe(run, Effect.flip)
      ])

      assert.deepStrictEqual(
        refused.map((error) => error._tag),
        ["TransactionNotFound", "SplitUnbalanced", "BeforeBudget", "PayeeNotFound", "TrackedNotBudgeted"]
      )
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("an agent clears, flags and approves transactions, and unclears one", () =>
    Effect.gen(function* () {
      const { run, chequing, coffee } = yield* withCoffee

      yield* Transactions.clearTransactions.run({ transactionIds: [coffee.id], cleared: true }).pipe(run)
      yield* Transactions.flagTransactions.run({ transactionIds: [coffee.id], flag: "red" }).pipe(run)
      yield* Transactions.approveTransactions.run({ transactionIds: [coffee.id] }).pipe(run)
      assert.deepInclude((yield* Transactions.listTransactions.run({ accountId: chequing.id }).pipe(run))[0], {
        cleared: "cleared",
        flag: "red",
        approved: true
      })
      yield* Transactions.clearTransactions.run({ transactionIds: [coffee.id], cleared: false }).pipe(run)
      assert.strictEqual(
        (yield* Transactions.listTransactions.run({ accountId: chequing.id }).pipe(run))[0]?.cleared,
        "uncleared"
      )
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("clearing, flagging and approving change nothing when a transaction is missing", () =>
    Effect.gen(function* () {
      const { run, coffee } = yield* withCoffee

      const missing = yield* Effect.all([
        Transactions.clearTransactions
          .run({ transactionIds: [coffee.id, missingTransaction], cleared: true })
          .pipe(run, Effect.flip),
        Transactions.flagTransactions.run({ transactionIds: [missingTransaction], flag: "red" }).pipe(run, Effect.flip),
        Transactions.approveTransactions.run({ transactionIds: [missingTransaction] }).pipe(run, Effect.flip)
      ])

      assert.deepStrictEqual(
        missing.map((error) => error._tag),
        ["TransactionNotFound", "TransactionNotFound", "TransactionNotFound"]
      )
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("an agent moves money between accounts, budgeting it only when it leaves or enters the budget", () =>
    Effect.gen(function* () {
      const { run, chequing, visa, rrsp, groceries } = yield* withBudget

      const payment = yield* Transactions.recordTransfer
        .run({ from: chequing.id, to: visa.id, date: day("2026-10-21"), amount: TransferAmount.make(dollars(200)) })
        .pipe(run)

      const saved = yield* Transactions.recordTransfer
        .run({
          from: chequing.id,
          to: rrsp.id,
          date: day("2026-10-22"),
          amount: TransferAmount.make(dollars(500)),
          memo: Memo.make("RRSP top-up"),
          placement: { _tag: "Category", categoryId: groceries.id }
        })
        .pipe(run)

      const listed = yield* Transactions.listTransactions.run({}).pipe(run)
      assert.deepStrictEqual(
        listed.map((entry) => [entry.id, entry.accountId, entry.amount, entry.placement._tag]),
        [
          [payment.out, chequing.id, dollars(-200), "Category"],
          [payment.in, visa.id, dollars(200), "None"],
          [saved.out, chequing.id, dollars(-500), "Category"],
          [saved.in, rrsp.id, dollars(500), "None"]
        ]
      )

      const refused = yield* Effect.all([
        Transactions.recordTransfer
          .run({ from: chequing.id, to: chequing.id, date: day("2026-10-21"), amount: TransferAmount.make(dollars(1)) })
          .pipe(run, Effect.flip),
        Transactions.recordTransfer
          .run({
            from: chequing.id,
            to: visa.id,
            date: day("2026-10-21"),
            amount: TransferAmount.make(dollars(1)),
            placement: { _tag: "Category", categoryId: groceries.id }
          })
          .pipe(run, Effect.flip),
        Transactions.recordTransfer
          .run({
            from: chequing.id,
            to: missingAccount,
            date: day("2026-10-21"),
            amount: TransferAmount.make(dollars(1))
          })
          .pipe(run, Effect.flip),
        Transactions.recordTransfer
          .run({ from: chequing.id, to: visa.id, date: day("2026-09-21"), amount: TransferAmount.make(dollars(1)) })
          .pipe(run, Effect.flip)
      ])

      assert.deepStrictEqual(
        refused.map((error) => error._tag),
        ["TransferToItself", "TransferWithinBudget", "AccountNotFound", "BeforeBudget"]
      )
    }).pipe(Effect.provide(TestServices))
  )
})

describe("editing transfers", () => {
  it.effect(
    "one side of a transfer keeps its direction, and a transfer inside the budget takes no category but a card payment keeps its payment category",
    () =>
      Effect.gen(function* () {
        const { run, chequing, visa, rrsp, groceries, home } = yield* withBudget

        const inside = yield* Transactions.recordTransfer
          .run({ from: chequing.id, to: visa.id, date: day("2026-10-21"), amount: TransferAmount.make(dollars(30)) })
          .pipe(run)

        const out = yield* Transactions.recordTransfer
          .run({
            from: chequing.id,
            to: rrsp.id,
            date: day("2026-10-21"),
            amount: TransferAmount.make(dollars(50)),
            placement: { _tag: "Category", categoryId: groceries.id }
          })
          .pipe(run)

        const larger = yield* Transactions.editTransaction
          .run({ transactionId: inside.out, amount: dollars(-45), memo: Memo.make("card payment") })
          .pipe(run)

        assert.deepInclude(larger, { amount: dollars(-45), memo: Memo.make("card payment") })

        const recategorised = yield* Transactions.editTransaction
          .run({ transactionId: out.out, placement: { _tag: "Category", categoryId: home.id } })
          .pipe(run)

        assert.deepStrictEqual(recategorised.placement, { _tag: "Category", categoryId: home.id })

        const refused = yield* Effect.all([
          Transactions.editTransaction
            .run({ transactionId: inside.out, placement: { _tag: "Category", categoryId: groceries.id } })
            .pipe(run, Effect.flip),
          Transactions.editTransaction
            .run({ transactionId: inside.in, placement: { _tag: "ReadyToAssign" } })
            .pipe(run, Effect.flip),
          Transactions.editTransaction.run({ transactionId: inside.out, amount: dollars(0) }).pipe(run, Effect.flip),
          Transactions.editTransaction.run({ transactionId: inside.out, amount: dollars(30) }).pipe(run, Effect.flip)
        ])

        assert.deepStrictEqual(
          refused.map((error) => error._tag),
          ["TransferWithinBudget", "TransferWithinBudget", "TransferSideChanged", "TransferSideChanged"]
        )
      }).pipe(Effect.provide(TestServices))
  )
})

describe("recording from the register", () => {
  it.effect("finds or adds the payee by name, leaves it out when blank, trims the memo, and edits the same way", () =>
    Effect.gen(function* () {
      const { run, chequing, groceries, costco } = yield* withBudget

      const named = yield* recordEntry({
        accountId: chequing.id,
        date: day("2026-10-20"),
        payee: " costco ",
        placement: { _tag: "Category", categoryId: groceries.id },
        memo: " weekly ",
        amount: dollars(-45),
        flag: "red"
      }).pipe(run)

      const blank = yield* recordEntry({
        accountId: chequing.id,
        date: day("2026-10-21"),
        payee: "  ",
        placement: { _tag: "ReadyToAssign" },
        memo: "",
        amount: dollars(100),
        flag: "none",
        cleared: false
      }).pipe(run)

      assert.deepStrictEqual(
        [named.payeeId, named.memo, named.flag, named.cleared, blank.payeeId, blank.cleared],
        [costco.id, "weekly", "red", "cleared", null, "uncleared"]
      )

      const edited = yield* editEntry(named.id, {
        date: day("2026-10-22"),
        payee: "",
        placement: { _tag: "ReadyToAssign" },
        memo: " refund ",
        amount: dollars(45),
        flag: "none"
      }).pipe(run)

      assert.deepStrictEqual(
        [edited.payeeId, edited.memo, edited.date, edited.amount, edited.flag],
        [null, Memo.make("refund"), day("2026-10-22"), dollars(45), "none"]
      )

      const weekly = yield* scheduleEntry(
        {
          accountId: chequing.id,
          date: day("2026-11-02"),
          payee: " costco ",
          placement: { _tag: "Category", categoryId: groceries.id },
          memo: " groceries ",
          amount: dollars(-80),
          flag: "green"
        },
        { _tag: "Weeks", every: Every.make(1) }
      ).pipe(run)

      const unnamed = yield* scheduleEntry(
        {
          accountId: chequing.id,
          date: day("2026-11-05"),
          payee: "",
          placement: { _tag: "ReadyToAssign" },
          memo: "",
          amount: dollars(2000),
          flag: "none"
        },
        { _tag: "Once" }
      ).pipe(run)

      const saving = yield* Configuration.openAccount
        .run({ name: AccountName.make("Savings"), kind: "savings", onBudget: true })
        .pipe(run)

      const loan = yield* Configuration.openAccount
        .run({ name: AccountName.make("Loan"), kind: "other", onBudget: false })
        .pipe(run)

      const out = yield* transferEntry({
        accountId: chequing.id,
        other: saving.id,
        date: day("2026-10-20"),
        memo: " top up ",
        amount: dollars(-200),
        categoryId: groceries.id
      }).pipe(run)

      const paid = yield* transferEntry({
        accountId: loan.id,
        other: chequing.id,
        date: day("2026-10-21"),
        memo: "",
        amount: dollars(250),
        categoryId: groceries.id
      }).pipe(run)

      const legs = yield* Transactions.listTransactions
        .run({ from: day("2026-10-20"), through: day("2026-10-21") })
        .pipe(run)

      assert.deepStrictEqual(
        legs
          .filter(
            (entry) => entry.id === out.out || entry.id === out.in || entry.id === paid.out || entry.id === paid.in
          )
          .map((entry) => [entry.accountId, entry.amount, entry.memo, entry.placement._tag, entry.cleared]),
        [
          [chequing.id, dollars(-200), "top up", "None", "cleared"],
          [saving.id, dollars(200), "top up", "None", "uncleared"],
          [chequing.id, dollars(-250), "", "Category", "uncleared"],
          [loan.id, dollars(250), "", "None", "cleared"]
        ]
      )
      assert.deepStrictEqual(
        [weekly.payeeId, weekly.memo, weekly.flag, weekly.start, unnamed.payeeId],
        [costco.id, Memo.make("groceries"), "green", day("2026-11-02"), null]
      )
    }).pipe(Effect.provide(TestServices))
  )
})

describe("scheduled transactions", () => {
  it.effect(
    "a schedule waits until its date, the nightly run enters it at midnight in the budget's time zone once, and Enter now still works",
    () =>
      Effect.gen(function* () {
        yield* atNow
        const user = yield* signedIn
        const run = asActor(user)
        yield* Configuration.createBudget.run({ name: BudgetName.make("Home") }).pipe(run)

        const chequing = yield* Configuration.openAccount
          .run({ name: AccountName.make("Chequing"), kind: "checking", onBudget: true })
          .pipe(run)

        const house = yield* Configuration.openAccount
          .run({ name: AccountName.make("House"), kind: "other", onBudget: false })
          .pipe(run)

        const bills = yield* Configuration.addGroup.run({ name: GroupName.make("Bills") }).pipe(run)

        const rent = yield* Configuration.addCategory
          .run({ groupId: bills.id, name: CategoryName.make("Rent") })
          .pipe(run)

        const landlord = yield* Transactions.addPayee.run({ name: Payee.make("Landlord") }).pipe(run)
        const placement = { _tag: "Category", categoryId: rent.id } as const

        const entered = Effect.map(Transactions.listTransactions.run({ accountId: chequing.id }).pipe(run), (entries) =>
          entries.map((entry) => `${entry.date} ${String(entry.approved)}`)
        )

        const saved = yield* Transactions.scheduleTransaction
          .run({
            accountId: chequing.id,
            start: day("2026-10-25"),
            amount: dollars(-1200),
            placement,
            repeat: { _tag: "Months", every: Every.make(1) },
            payeeId: landlord.id
          })
          .pipe(run)

        const waiting = yield* Transactions.listScheduled.run({}).pipe(run)
        yield* enterEveryBudget
        const beforeMidnight = yield* entered
        yield* at("2026-10-25T03:59:00Z")
        yield* enterEveryBudget
        const lastMinute = yield* entered
        yield* at("2026-10-25T04:00:00Z")
        yield* enterEveryBudget
        yield* enterEveryBudget
        const atMidnight = yield* entered
        const next = yield* Transactions.listScheduled.run({ accountId: chequing.id }).pipe(run)
        const now = yield* Transactions.enterScheduled.run({ scheduleId: saved.id }).pipe(run)
        const moved = yield* Transactions.listScheduled.run({ accountId: chequing.id }).pipe(run)
        const elsewhere = yield* Transactions.listScheduled.run({ accountId: house.id }).pipe(run)

        assert.deepStrictEqual(
          waiting.map((entry) => `${entry.payee} ${entry.next} ${String(entry.amount)}`),
          ["Landlord 2026-10-25 -1200000"]
        )
        assert.deepStrictEqual(
          waiting.map((entry) => entry.assignment),
          [placement]
        )
        assert.deepStrictEqual([beforeMidnight, lastMinute, atMidnight], [[], [], ["2026-10-25 false"]])
        assert.deepStrictEqual(
          next.map((entry) => entry.next),
          [day("2026-11-25")]
        )
        assert.deepStrictEqual([now.date, now.approved, now.payeeId], [day("2026-10-25"), true, landlord.id])
        assert.deepStrictEqual([moved.map((entry) => entry.next), elsewhere], [[day("2026-12-25")], []])
      }).pipe(Effect.provide(TestServices))
  )

  it.effect("the budget the YNAB copy writes into is left to YNAB, which enters its own schedules", () =>
    Effect.gen(function* () {
      yield* atNow
      const actor = yield* signedIn
      const run = asActor(actor)
      yield* Configuration.createBudget.run({ name: BudgetName.make("Home") }).pipe(run)

      const chequing = yield* Configuration.openAccount
        .run({ name: AccountName.make("Chequing"), kind: "checking", onBudget: true })
        .pipe(run)

      yield* Transactions.scheduleTransaction
        .run({
          accountId: chequing.id,
          start: day("2026-10-25"),
          amount: dollars(-1200),
          placement: { _tag: "None" },
          repeat: { _tag: "Months", every: Every.make(1) }
        })
        .pipe(run)
      yield* (yield* Ynab).start(actor.userId, Month.make("2026-10"), firstBudget(actor.userId))

      yield* at("2026-10-25T04:00:00Z")
      yield* enterEveryBudget

      const chequingTransactions = yield* Transactions.listTransactions.run({ accountId: chequing.id }).pipe(run)
      assert.deepStrictEqual(chequingTransactions, [])
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("a budget whose owner can't be read is skipped, and the nightly run still finishes", () =>
    Effect.gen(function* () {
      yield* atNow
      const log = yield* EventLog
      yield* log.append(StoreId.make("01900000-0000-7000-8000-0000000000aa"), [
        {
          name: "v1.BudgetCreated",
          args: { name: "Lost", currency: "CAD", firstMonth: "2026-10" },
          seqNum: EventSequenceNumber.Global.make(1),
          parentSeqNum: EventSequenceNumber.Global.make(0),
          clientId: "phone",
          sessionId: "session"
        }
      ])

      const entered = yield* enterEveryBudget
      assert.isUndefined(entered)
    }).pipe(Effect.provide(TestServices))
  )

  it.effect(
    "a schedule must start after today, is refused where a transaction would be, and one with nothing left can't be entered",
    () =>
      Effect.gen(function* () {
        yield* atNow
        const user = yield* signedIn
        const run = asActor(user)
        yield* Configuration.createBudget.run({ name: BudgetName.make("Home") }).pipe(run)

        const house = yield* Configuration.openAccount
          .run({ name: AccountName.make("House"), kind: "other", onBudget: false })
          .pipe(run)

        const once = yield* Transactions.scheduleTransaction
          .run({
            accountId: house.id,
            start: day("2026-10-26"),
            amount: dollars(5000),
            placement: { _tag: "None" },
            repeat: { _tag: "Once" },
            memo: Memo.make("appraisal"),
            flag: "blue",
            ends: day("2026-12-31")
          })
          .pipe(run)

        yield* Transactions.enterScheduled.run({ scheduleId: once.id }).pipe(run)

        const refused = yield* Effect.all([
          Transactions.scheduleTransaction
            .run({
              accountId: house.id,
              start: day("2026-10-24"),
              amount: dollars(10),
              placement: { _tag: "None" },
              repeat: { _tag: "Once" }
            })
            .pipe(run, Effect.flip),
          Transactions.scheduleTransaction
            .run({
              accountId: house.id,
              start: day("2026-11-02"),
              amount: dollars(-10),
              placement: { _tag: "ReadyToAssign" },
              repeat: { _tag: "Once" }
            })
            .pipe(run, Effect.flip),
          Transactions.enterScheduled.run({ scheduleId: once.id }).pipe(run, Effect.flip),
          Transactions.enterScheduled
            .run({ scheduleId: ScheduledTransactionId.make("01900000-0000-7000-8000-f00000000009") })
            .pipe(run, Effect.flip)
        ])

        assert.deepStrictEqual(
          refused.map((error) => error._tag),
          ["ScheduleNotInFuture", "TrackedNotBudgeted", "ScheduleNotFound", "ScheduleNotFound"]
        )
        const scheduled = yield* Transactions.listScheduled.run({}).pipe(run)
        assert.deepStrictEqual(scheduled, [])
      }).pipe(Effect.provide(TestServices))
  )
})

describe("the default for entered transactions", () => {
  it.effect("a new budget enters transactions cleared, and once the default is uncleared they start uncleared", () =>
    Effect.gen(function* () {
      const { run, chequing, visa } = yield* withBudget

      const entered = (amount: number) =>
        Transactions.recordTransaction
          .run({
            accountId: chequing.id,
            date: day("2026-10-20"),
            amount: dollars(amount),
            placement: { _tag: "ReadyToAssign" }
          })
          .pipe(run)

      const first = yield* entered(-5)
      yield* Configuration.setEnteredCleared.run({ cleared: false }).pipe(run)
      const second = yield* entered(-6)

      const asked = yield* Transactions.recordTransaction
        .run({
          accountId: chequing.id,
          date: day("2026-10-20"),
          amount: dollars(-7),
          placement: { _tag: "ReadyToAssign" },
          cleared: true
        })
        .pipe(run)

      const moved = yield* transferEntry({
        accountId: chequing.id,
        other: visa.id,
        date: day("2026-10-20"),
        memo: "",
        amount: dollars(-40),
        categoryId: null
      }).pipe(run)

      const legs = yield* Transactions.listTransactions.run({ accountId: chequing.id }).pipe(run)

      assert.deepStrictEqual([first.cleared, second.cleared, asked.cleared], ["cleared", "uncleared", "cleared"])
      assert.strictEqual(legs.find((entry) => entry.id === moved.out)?.cleared, "uncleared")
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("there is no default to set before the budget exists", () =>
    Effect.gen(function* () {
      yield* atNow
      const user = yield* signedIn
      const run = asActor(user)
      const refused = yield* Configuration.setEnteredCleared.run({ cleared: false }).pipe(run, Effect.flip)

      assert.strictEqual(refused._tag, "NoBudget")
    }).pipe(Effect.provide(TestServices))
  )
})

describe("reconciling", () => {
  it.effect(
    "a matching balance reconciles the cleared transactions; a different one is refused unless adjusted, which records the difference",
    () =>
      Effect.gen(function* () {
        yield* atNow
        const user = yield* signedIn
        const run = asActor(user)
        yield* Configuration.createBudget.run({ name: BudgetName.make("Home") }).pipe(run)

        const chequing = yield* Configuration.openAccount
          .run({ name: AccountName.make("Chequing"), kind: "checking", onBudget: true })
          .pipe(run)

        const house = yield* Configuration.openAccount
          .run({ name: AccountName.make("House"), kind: "other", onBudget: false })
          .pipe(run)

        yield* Transactions.recordTransaction
          .run({
            accountId: chequing.id,
            date: day("2026-10-02"),
            amount: dollars(1000),
            placement: { _tag: "ReadyToAssign" },
            cleared: true
          })
          .pipe(run)
        yield* Transactions.recordTransaction
          .run({
            accountId: chequing.id,
            date: day("2026-10-03"),
            amount: dollars(-50),
            placement: { _tag: "ReadyToAssign" },
            cleared: false
          })
          .pipe(run)

        const matched = yield* Transactions.reconcileAccount
          .run({ accountId: chequing.id, balance: dollars(1000) })
          .pipe(run)

        const refused = yield* Transactions.reconcileAccount
          .run({ accountId: chequing.id, balance: dollars(990) })
          .pipe(run, Effect.flip)

        const adjusted = yield* Transactions.reconcileAccount
          .run({ accountId: chequing.id, balance: dollars(990), adjust: true })
          .pipe(run)

        const tracked = yield* Transactions.reconcileAccount
          .run({ accountId: house.id, balance: dollars(250000), adjust: true })
          .pipe(run)

        const entries = yield* Transactions.listTransactions.run({ accountId: chequing.id }).pipe(run)

        assert.deepStrictEqual([matched.on, matched.adjustment], [day("2026-10-24"), null])
        assert.deepStrictEqual(refused, new ReconcileMismatch({ difference: dollars(-10) }))
        assert.deepStrictEqual(
          [adjusted.adjustment?.amount, adjusted.adjustment?.placement, tracked.adjustment?.placement],
          [dollars(-10), { _tag: "ReadyToAssign" }, { _tag: "None" }]
        )
        assert.deepStrictEqual(
          entries.map((entry) => [entry.amount, entry.cleared]),
          [
            [dollars(1000), "reconciled"],
            [dollars(-50), "uncleared"],
            [dollars(-10), "reconciled"]
          ]
        )
      }).pipe(Effect.provide(TestServices))
  )
})

describe("auto-assigning", () => {
  it.effect(
    "fills targets for the chosen categories or every one, resets them, and refuses a month before the budget",
    () =>
      Effect.gen(function* () {
        yield* atNow
        const user = yield* signedIn
        const run = asActor(user)
        yield* Configuration.createBudget.run({ name: BudgetName.make("Home") }).pipe(run)
        yield* Configuration.openAccount
          .run({ name: AccountName.make("Chequing"), kind: "checking", onBudget: true, balance: dollars(3000) })
          .pipe(run)
        const bills = yield* Configuration.addGroup.run({ name: GroupName.make("Bills") }).pipe(run)

        const rent = yield* Configuration.addCategory
          .run({ groupId: bills.id, name: CategoryName.make("Rent") })
          .pipe(run)

        const food = yield* Configuration.addCategory
          .run({ groupId: bills.id, name: CategoryName.make("Food") })
          .pipe(run)

        yield* Configuration.setTarget
          .run({ categoryId: rent.id, target: { _tag: "Custom", amount: dollars(1200), behavior: "set_aside" } })
          .pipe(run)
        yield* Configuration.setTarget
          .run({ categoryId: food.id, target: { _tag: "Custom", amount: dollars(300), behavior: "set_aside" } })
          .pipe(run)
        const october = Month.make("2026-10")

        const assigned = Effect.map(budgetView(Option.some(october)).pipe(run), (view) =>
          Option.match(view, {
            onNone: () => [],
            onSome: (shown) => shown.month.categories.map((entry) => entry.assigned)
          })
        )

        const onlyRent = yield* Transactions.autoAssign
          .run({ month: october, kind: "underfunded", categoryIds: [rent.id] })
          .pipe(run)

        const afterRent = yield* assigned

        const everything = yield* Transactions.autoAssign
          .run({ month: october, kind: "underfunded", categoryIds: [] })
          .pipe(run)

        const again = yield* Transactions.autoAssign
          .run({ month: october, kind: "underfunded", categoryIds: [] })
          .pipe(run)

        const reset = yield* Transactions.autoAssign
          .run({ month: october, kind: "resetAssigned", categoryIds: [] })
          .pipe(run)

        const early = yield* Transactions.autoAssign
          .run({ month: Month.make("2026-01"), kind: "underfunded", categoryIds: [] })
          .pipe(run, Effect.flip)

        assert.deepStrictEqual(onlyRent, [{ categoryId: rent.id, amount: dollars(1200) }])
        assert.deepStrictEqual(afterRent, [dollars(1200)])
        assert.deepStrictEqual(everything, [{ categoryId: food.id, amount: dollars(300) }])
        assert.deepStrictEqual(again, [])
        assert.deepStrictEqual(
          reset.map((entry) => entry.amount),
          [dollars(0), dollars(0)]
        )
        assert.strictEqual(early._tag, "BeforeBudget")
      }).pipe(Effect.provide(TestServices))
  )
})
