import { assert, describe, it } from "@effect/vitest"
import * as fc from "fast-check"
import { Day } from "@sth-life/kernel/Day.ts"
import { AccountId, CategoryId } from "../../kernel/Ids.ts"
import { dollars, milliunits } from "../../kernel/Money.ts"
import { Month, addMonths } from "../../kernel/Month.ts"
import {
  SplitUnbalanced,
  accountsRecalculated,
  categoriesOf,
  linesOf,
  monthEntries,
  negated,
  offBudget,
  splitTotal,
  TrackedNotBudgeted,
  TransferSideChanged,
  TransferToItself,
  TransferWithinBudget,
  edited,
  transferDirection,
  transferEditRefused,
  transferPlacementFor,
  transferPlacements,
  unbalanced,
  shareOf,
  splitLeft,
  splitLineOf,
  splitLinesOf,
  splitProblem
} from "./Ledger.ts"
import { Result } from "effect"
import { PayeeId, TransactionId } from "../../kernel/Ids.ts"
import { Option } from "effect"
import type { Line, Placement } from "./Ledger.ts"
import { Memo } from "./Transaction.ts"

const groceries = CategoryId.make("01900000-0000-7000-8000-000000000001")
const rent = CategoryId.make("01900000-0000-7000-8000-000000000002")
const day = Day.make("2026-02-14")
const february = Month.make("2026-02")

describe("Ledger", () => {
  it("a transaction puts its amount into a category, into Ready to Assign, nowhere, or into each split line", () => {
    assert.deepStrictEqual(linesOf(day, dollars(-40), { _tag: "Category", categoryId: groceries }), [
      { month: february, categoryId: groceries, amount: dollars(-40) }
    ])
    assert.deepStrictEqual(linesOf(day, dollars(3500), { _tag: "ReadyToAssign" }), [
      { month: february, categoryId: null, amount: dollars(3500) }
    ])
    assert.deepStrictEqual(linesOf(day, dollars(-500), { _tag: "None" }), [])
    assert.deepStrictEqual(
      linesOf(day, dollars(-60), {
        _tag: "Split",
        lines: [
          { to: { _tag: "Category", categoryId: groceries }, amount: dollars(-45), memo: Memo.make("food") },
          { to: { _tag: "ReadyToAssign" }, amount: dollars(-15), memo: Memo.make("") }
        ]
      }),
      [
        { month: february, categoryId: groceries, amount: dollars(-45) },
        { month: february, categoryId: null, amount: dollars(-15) }
      ]
    )
  })

  it("months between two ends come out in order, empty ones included, with inflows and each category's sums", () => {
    const lines: ReadonlyArray<Line> = [
      { month: february, categoryId: null, amount: dollars(3500) },
      { month: february, categoryId: groceries, amount: dollars(-40) },
      { month: february, categoryId: groceries, amount: dollars(-10) },
      { month: Month.make("2026-04"), categoryId: rent, amount: dollars(-1800) }
    ]

    const assigned = [
      { month: february, categoryId: rent, amount: dollars(1800) },
      { month: february, categoryId: groceries, amount: dollars(400) }
    ]

    assert.deepStrictEqual(monthEntries(lines, assigned, february, Month.make("2026-04")), [
      {
        month: february,
        inflows: dollars(3500),
        categories: [
          { categoryId: rent, assigned: dollars(1800), activity: dollars(0) },
          { categoryId: groceries, assigned: dollars(400), activity: dollars(-50) }
        ]
      },
      { month: Month.make("2026-03"), inflows: dollars(0), categories: [] },
      {
        month: Month.make("2026-04"),
        inflows: dollars(0),
        categories: [{ categoryId: rent, assigned: dollars(0), activity: dollars(-1800) }]
      }
    ])
  })

  it("lines spent on a card are summed per card, and every month knows each card's payment category", () => {
    const visa = AccountId.make("01900000-0000-7000-8000-0000000000a1")
    const visaPayment = CategoryId.make("01900000-0000-7000-8000-0000000000b1")
    const cards = [{ card: visa, payment: visaPayment }]

    const lines: ReadonlyArray<Line> = [
      ...linesOf(Day.make("2026-02-03"), dollars(-40), { _tag: "Category", categoryId: groceries }, visa),
      ...linesOf(Day.make("2026-02-09"), dollars(-15), { _tag: "Category", categoryId: groceries }, visa),
      ...linesOf(Day.make("2026-02-10"), dollars(-5), { _tag: "Category", categoryId: groceries })
    ]

    assert.deepStrictEqual(monthEntries(lines, [], february, february, cards), [
      {
        month: february,
        inflows: dollars(0),
        categories: [
          {
            categoryId: groceries,
            assigned: dollars(0),
            activity: dollars(-60),
            onCards: [{ card: visa, amount: dollars(-55) }]
          }
        ],
        cards
      }
    ])
  })

  it("taking a transaction's lines back out leaves nothing behind in any month", () => {
    const line = fc.record({
      month: fc.integer({ min: 0, max: 5 }).map((offset) => addMonths(february, offset)),
      categoryId: fc.constantFrom(groceries, rent, null),
      amount: fc.integer({ min: -1_000_000, max: 1_000_000 }).map(milliunits)
    })

    fc.assert(
      fc.property(fc.array(line), fc.array(line), (kept, removed) => {
        const before = monthEntries(kept, [], february, addMonths(february, 5))
        const after = monthEntries([...kept, ...removed, ...negated(removed)], [], february, addMonths(february, 5))

        const totals = (entries: typeof before) =>
          entries.map((entry) => [
            entry.inflows,
            ...entry.categories.map((category) => [category.categoryId, category.activity])
          ])

        const nonzero = (entries: typeof before) =>
          totals(entries).map((month) => month.filter((item) => !Array.isArray(item) || item[1] !== 0))

        assert.deepStrictEqual(nonzero(after), nonzero(before))
      })
    )
  })
})

describe("account balances by month", () => {
  const checking = AccountId.make("01900000-0000-7000-8000-a00000000001")
  const visa = AccountId.make("01900000-0000-7000-8000-a00000000002")
  const march = Month.make("2026-03")

  it("each month ends with the cleared and working balance so far, carrying from the month before", () => {
    assert.deepStrictEqual(
      accountsRecalculated({
        from: february,
        seeds: [{ accountId: checking, month: Month.make("2026-01"), cleared: dollars(100), working: dollars(120) }],
        stored: [
          { accountId: checking, month: february, amount: dollars(50), cleared: true },
          { accountId: visa, month: march, amount: dollars(-30), cleared: false }
        ],
        removed: [{ accountId: checking, month: february, amount: dollars(50), cleared: true }],
        added: [{ accountId: checking, month: february, amount: dollars(50), cleared: false }],
        lastStored: march
      }),
      [
        { accountId: checking, month: february, cleared: dollars(100), working: dollars(170) },
        { accountId: checking, month: march, cleared: dollars(100), working: dollars(170) },
        { accountId: visa, month: february, cleared: dollars(0), working: dollars(0) },
        { accountId: visa, month: march, cleared: dollars(0), working: dollars(-30) }
      ]
    )
  })

  it("with nothing stored yet, the months run from the change to its own month", () => {
    assert.deepStrictEqual(
      accountsRecalculated({
        from: february,
        seeds: [],
        stored: [],
        removed: [],
        added: [{ accountId: visa, month: february, amount: dollars(-5), cleared: true }],
        lastStored: undefined
      }),
      [{ accountId: visa, month: february, cleared: dollars(-5), working: dollars(-5) }]
    )
  })
})

describe("placements", () => {
  const housing = CategoryId.make("01900000-0000-7000-8000-0000000000c1")
  const food = CategoryId.make("01900000-0000-7000-8000-0000000000c2")

  const split = {
    _tag: "Split" as const,
    lines: [
      { to: { _tag: "Category" as const, categoryId: housing }, amount: dollars(-30), memo: Memo.make("") },
      { to: { _tag: "ReadyToAssign" as const }, amount: dollars(10), memo: Memo.make("") },
      { to: { _tag: "Category" as const, categoryId: food }, amount: dollars(-5), memo: Memo.make("") }
    ]
  }

  it("a placement names the categories it touches, and a split totals its lines", () => {
    assert.deepStrictEqual(categoriesOf({ _tag: "Category", categoryId: housing }), [housing])
    assert.deepStrictEqual(categoriesOf(split), [housing, food])
    assert.deepStrictEqual([categoriesOf({ _tag: "ReadyToAssign" }), categoriesOf({ _tag: "None" })], [[], []])
    assert.strictEqual(splitTotal(split, dollars(-99)), dollars(-25))
    assert.strictEqual(splitTotal({ _tag: "None" }, dollars(-99)), dollars(-99))
    assert.strictEqual(
      new SplitUnbalanced({ amount: dollars(-99), total: dollars(-25) }).message,
      "The split lines must add up to the transaction's amount"
    )
    const savings = AccountId.make("01900000-0000-7000-8000-0000000000e1")
    assert.deepStrictEqual(offBudget(savings, false, { _tag: "None" }), Option.none())
    assert.deepStrictEqual(offBudget(savings, true, split), Option.none())
    assert.deepStrictEqual(
      offBudget(savings, false, split),
      Option.some(new TrackedNotBudgeted({ accountId: savings }))
    )
    assert.strictEqual(
      new TrackedNotBudgeted({ accountId: savings }).message,
      "This account is only tracked, so its transactions can't go to a category or Ready to Assign"
    )
    assert.deepStrictEqual(unbalanced(split, dollars(-25)), Option.none())
    assert.deepStrictEqual(unbalanced({ _tag: "None" }, dollars(-99)), Option.none())
    assert.deepStrictEqual(
      unbalanced(split, dollars(-99)),
      Option.some(new SplitUnbalanced({ amount: dollars(-99), total: dollars(-25) }))
    )
  })
})

const budget = (accountId: AccountId) => ({ accountId, onBudget: true })

const tracked = (accountId: AccountId) => ({ accountId, onBudget: false })

describe("edits and transfers", () => {
  const chequing = AccountId.make("01900000-0000-7000-8000-0000000000f1")
  const loan = AccountId.make("01900000-0000-7000-8000-0000000000f2")
  const savings = AccountId.make("01900000-0000-7000-8000-0000000000f3")
  const car = CategoryId.make("01900000-0000-7000-8000-0000000000f4")
  const toCar = { _tag: "Category" as const, categoryId: car }
  const none = { _tag: "None" as const }

  it("an edit replaces only what it names", () => {
    const transaction = {
      id: TransactionId.make("01900000-0000-7000-8000-0000000000f5"),
      accountId: chequing,
      date: Day.make("2026-10-01"),
      payeeId: PayeeId.make("01900000-0000-7000-8000-0000000000f6"),
      amount: dollars(-10),
      memo: Memo.make("lunch"),
      flag: "none" as const,
      cleared: "uncleared" as const,
      approved: true,
      externalId: null,
      placement: none
    }

    assert.deepStrictEqual(edited(transaction, { amount: dollars(-12), payeeId: null }), {
      ...transaction,
      amount: dollars(-12),
      payeeId: null
    })
    assert.deepStrictEqual(edited(transaction, {}), transaction)
  })

  it("paying a card from a budget account comes out of its payment category; a cash advance puts money back there", () => {
    const visa = AccountId.make("01900000-0000-7000-8000-0000000000a1")
    const visaPayment = CategoryId.make("01900000-0000-7000-8000-0000000000b1")
    const card = { accountId: visa, onBudget: true, payment: visaPayment }
    const toPayment: Placement = { _tag: "Category", categoryId: visaPayment }

    assert.deepStrictEqual(
      transferPlacements(budget(chequing), card, null),
      Result.succeed({ out: toPayment, in: none })
    )
    assert.deepStrictEqual(
      transferPlacements(card, budget(chequing), null),
      Result.succeed({ out: none, in: toPayment })
    )
    assert.deepStrictEqual(
      transferPlacements(card, { accountId: savings, onBudget: true, payment: groceries }, null),
      Result.succeed({ out: none, in: none })
    )
  })

  it("a transfer between budget and tracking budgets the budget side; within one side it takes no placement", () => {
    assert.deepStrictEqual(
      transferPlacements(budget(chequing), tracked(loan), toCar),
      Result.succeed({ out: toCar, in: none })
    )
    assert.deepStrictEqual(
      transferPlacements(tracked(loan), budget(chequing), null),
      Result.succeed({ out: none, in: none })
    )
    assert.deepStrictEqual(
      transferPlacements(tracked(loan), budget(chequing), toCar),
      Result.succeed({ out: none, in: toCar })
    )
    assert.deepStrictEqual(
      transferPlacements(budget(chequing), budget(savings), null),
      Result.succeed({ out: none, in: none })
    )
    assert.deepStrictEqual(
      transferPlacements(budget(chequing), budget(savings), toCar),
      Result.fail(new TransferWithinBudget())
    )
    assert.deepStrictEqual(
      transferPlacements(budget(chequing), budget(chequing), null),
      Result.fail(new TransferToItself())
    )
    assert.strictEqual(new TransferToItself().message, "A transfer goes between two different accounts")
    assert.strictEqual(
      new TransferWithinBudget().message,
      "Money moving between two accounts on the same side of the budget takes no category"
    )
  })
})

describe("editing a transfer side", () => {
  const side = {
    id: TransactionId.make("01900000-0000-7000-8000-0000000000f7"),
    accountId: AccountId.make("01900000-0000-7000-8000-0000000000f8"),
    date: Day.make("2026-10-01"),
    payeeId: null,
    amount: dollars(-30),
    memo: Memo.make(""),
    flag: "none" as const,
    cleared: "uncleared" as const,
    approved: true,
    externalId: null,
    placement: { _tag: "None" as const }
  }

  const food = { _tag: "Category" as const, categoryId: CategoryId.make("01900000-0000-7000-8000-0000000000f9") }

  it("a side keeps its direction and a non-zero amount, and a same-side transfer takes no placement", () => {
    assert.deepStrictEqual(transferEditRefused(side, { ...side, amount: dollars(-45) }, true, true), Option.none())
    assert.deepStrictEqual(
      transferEditRefused(side, { ...side, amount: dollars(0) }, true, true),
      Option.some(new TransferSideChanged())
    )
    assert.deepStrictEqual(
      transferEditRefused(side, { ...side, amount: dollars(30) }, false, true),
      Option.some(new TransferSideChanged())
    )
    assert.deepStrictEqual(
      transferEditRefused(side, { ...side, placement: food }, true, true),
      Option.some(new TransferWithinBudget())
    )
    assert.deepStrictEqual(transferEditRefused(side, { ...side, placement: food }, false, true), Option.none())
    const payment = { ...side, placement: food }
    const other = { _tag: "Category" as const, categoryId: CategoryId.make("01900000-0000-7000-8000-0000000000fa") }
    assert.deepStrictEqual(
      [
        transferEditRefused(payment, { ...payment, amount: dollars(-50) }, true, true),
        transferEditRefused(payment, { ...payment, placement: other }, true, true),
        transferEditRefused(payment, { ...payment, placement: { _tag: "ReadyToAssign" } }, true, true)
      ],
      [Option.none(), Option.some(new TransferWithinBudget()), Option.some(new TransferWithinBudget())]
    )
    assert.strictEqual(
      new TransferSideChanged().message,
      "A transfer keeps its direction and can't be zero; delete it and record a new transfer instead"
    )
  })
})

describe("a transfer from the register", () => {
  const here = AccountId.make("01900000-0000-7000-8000-a00000000001")
  const other = AccountId.make("01900000-0000-7000-8000-a00000000002")
  const loan = CategoryId.make("01900000-0000-7000-8000-c00000000001")

  it("money out of this account goes to the other one, money in comes from it", () => {
    assert.deepStrictEqual(
      [transferDirection(here, other, dollars(-200)), transferDirection(here, other, dollars(75))],
      [
        { from: here, to: other, amount: dollars(200) },
        { from: other, to: here, amount: dollars(75) }
      ]
    )
  })

  it("only a transfer that leaves or enters the budget takes the chosen category", () => {
    const budgetEnd = { accountId: here, onBudget: true }
    const trackedEnd = { accountId: other, onBudget: false }

    assert.deepStrictEqual(
      [
        transferPlacementFor(budgetEnd, { ...budgetEnd, accountId: other }, loan),
        transferPlacementFor(budgetEnd, trackedEnd, null),
        transferPlacementFor(budgetEnd, trackedEnd, loan)
      ],
      [null, null, { _tag: "Category", categoryId: loan }]
    )
  })
})

describe("drafting a split", () => {
  const food = { _tag: "Category" as const, categoryId: CategoryId.make("01900000-0000-7000-8000-c00000000001") }
  const line = (to: typeof food | null, amount: number) => ({ to, amount: dollars(amount), memo: Memo.make("") })

  it("what's left to split is the amount less every line", () => {
    assert.strictEqual(splitLeft([line(food, -100), line(null, -40)], dollars(-150)), dollars(-10))
  })

  it("every line needs a category, then the lines must add up to the amount", () => {
    assert.deepStrictEqual(
      splitProblem([line(food, -150), line(null, 0)], dollars(-150)),
      Option.some("Choose a category for every split line")
    )
    assert.deepStrictEqual(
      splitProblem([line(food, -100), line(food, -40)], dollars(-150)),
      Option.some("The split lines must add up to the transaction's amount")
    )
    assert.deepStrictEqual(splitProblem([line(food, -100), line(food, -50)], dollars(-150)), Option.none())
  })

  it("a split line and the share a register row shows turn into each other, Ready to Assign having no category", () => {
    const lines = [
      { to: food, amount: dollars(-100), memo: Memo.make("food") },
      { to: { _tag: "ReadyToAssign" as const }, amount: dollars(-5), memo: Memo.make("") }
    ]

    assert.deepStrictEqual(
      lines.map(shareOf).map((share) => share.categoryId),
      [food.categoryId, null]
    )
    assert.deepStrictEqual(lines.map(shareOf).map(splitLineOf), lines)
  })

  it("only lines with a category become the split", () => {
    assert.deepStrictEqual(splitLinesOf([line(food, -100), line(null, -50)]), [
      { to: food, amount: dollars(-100), memo: Memo.make("") }
    ])
  })
})
