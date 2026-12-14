import { createHash } from "node:crypto"
import { mkdirSync } from "node:fs"

type Account = { readonly name: string; readonly type: string; readonly onBudget: boolean; readonly balance: number }

type Bill = { readonly payee: string; readonly account: string; readonly day: number; readonly varies?: boolean }

type Spend = { readonly payees: ReadonlyArray<string>; readonly account: string; readonly count: number }

type Category = {
  readonly name: string
  readonly monthly?: number
  readonly bill?: Bill
  readonly spend?: Spend
  readonly over?: boolean
  readonly holds?: ReadonlyArray<string>
  readonly saving?: { readonly to: string; readonly day: number }
  readonly buffer?: boolean
  readonly goal?: number
}

type Spec = {
  readonly planName: string
  readonly today: string
  readonly start: string
  readonly accounts: ReadonlyArray<Account>
  readonly pay: {
    readonly payee: string
    readonly account: string
    readonly amount: number
    readonly days: ReadonlyArray<number>
  }
  readonly moves: ReadonlyArray<{
    readonly from: string
    readonly to: string
    readonly amount: number
    readonly day: number
  }>
  readonly groups: ReadonlyArray<{ readonly name: string; readonly categories: ReadonlyArray<Category> }>
  readonly readyToAssign: number
}

type Txn = {
  readonly date: string
  readonly amount: number
  readonly account: string
  readonly payee: string
  readonly category: string | null
  readonly transferTo: string | null
  readonly key: string
}

const [specPath, outDir] = process.argv.slice(2)

if (specPath === undefined || outDir === undefined) throw new Error("usage: sample-plan <spec.json> <out folder>")

const spec: Spec = await Bun.file(specPath).json()

const idOf = (key: string): string => {
  const hex = createHash("sha256").update(`sandbox:${key}`).digest("hex")

  return [hex.slice(0, 8), hex.slice(8, 12), `4${hex.slice(13, 16)}`, `8${hex.slice(17, 20)}`, hex.slice(20, 32)].join(
    "-"
  )
}

const milli = (dollars: number): number => Math.round(dollars * 100) * 10

const money = (milliunits: number) => ({
  formatted: `${milliunits < 0 ? "-" : ""}$${(Math.abs(milliunits) / 1000).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
  currency: milliunits / 1000
})

const seeded = (seed: string) => {
  const hex = createHash("sha256").update(seed).digest("hex")

  return parseInt(hex.slice(0, 8), 16) / 0xffffffff
}

const pad = (value: number) => String(value).padStart(2, "0")

const daysIn = (month: string): number => {
  const [year = 2000, number = 1] = month.split("-").map(Number)
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)

  return [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][number - 1] ?? 30
}

const monthsFrom = (start: string, through: string): ReadonlyArray<string> => {
  const [y0 = 2000, m0 = 1] = start.split("-").map(Number)
  const [y1 = 2000, m1 = 1] = through.split("-").map(Number)
  const count = (y1 - y0) * 12 + (m1 - m0) + 1

  return Array.from({ length: count }, (_, index) => {
    const total = m0 - 1 + index

    return `${y0 + Math.floor(total / 12)}-${pad((total % 12) + 1)}`
  })
}

const dayIn = (month: string, day: number): string =>
  `${month}-${pad(day === 0 ? daysIn(month) : Math.min(day, daysIn(month)))}`

const nextMonth = (month: string): string => monthsFrom(month, "9999-12")[1] ?? month

const thisMonth = spec.today.slice(0, 7)
const months = monthsFrom(spec.start, thisMonth)

const categories = spec.groups.flatMap((group) =>
  group.categories.map((category) => ({ ...category, group: group.name }))
)

const happened = (txn: Txn) => txn.date <= spec.today

const billTxns = categories.flatMap((category) =>
  [category.bill].flatMap((bill) =>
    bill === undefined
      ? []
      : months.map((month): Txn => {
          const wobble = bill.varies === true ? 0.85 + seeded(`${category.name}${month}`) * 0.3 : 1

          return {
            date: dayIn(month, bill.day),
            amount: -milli((category.monthly ?? 0) * wobble),
            account: bill.account,
            payee: bill.payee,
            category: category.name,
            transferTo: null,
            key: `${category.name}:${month}`
          }
        })
  )
)

const spendTxns = categories.flatMap((category) =>
  [category.spend].flatMap((spend) =>
    spend === undefined
      ? []
      : months.flatMap((month) => {
          const factor =
            category.over === true && month === thisMonth ? 1.18 : 0.78 + seeded(`${category.name}${month}f`) * 0.2

          const weights = Array.from(
            { length: spend.count },
            (_, index) => 0.4 + seeded(`${category.name}${month}${index}w`)
          )

          const total = weights.reduce((sum, weight) => sum + weight, 0)

          return weights.map((weight, index): Txn => ({
            date: dayIn(
              month,
              1 +
                Math.floor(((index + seeded(`${category.name}${month}${index}d`)) / spend.count) * (daysIn(month) - 1))
            ),
            amount: -milli(((category.monthly ?? 0) * factor * weight) / total),
            account: spend.account,
            payee:
              spend.payees[Math.floor(seeded(`${category.name}${month}${index}p`) * spend.payees.length)] ?? "Store",
            category: category.name,
            transferTo: null,
            key: `${category.name}:${month}:${index}`
          }))
        })
  )
)

const payTxns = months.flatMap((month) =>
  spec.pay.days.map((day): Txn => ({
    date: dayIn(month, day),
    amount: milli(spec.pay.amount),
    account: spec.pay.account,
    payee: spec.pay.payee,
    category: "Inflow: Ready to Assign",
    transferTo: null,
    key: `pay:${month}:${day}`
  }))
)

const transferPair = (from: string, to: string, amount: number, date: string, key: string, category: string | null) => [
  {
    date,
    amount: -milli(amount),
    account: from,
    payee: `Transfer : ${to}`,
    category,
    transferTo: to,
    key: `${key}:out`
  },
  {
    date,
    amount: milli(amount),
    account: to,
    payee: `Transfer : ${from}`,
    category: null,
    transferTo: from,
    key: `${key}:in`
  }
]

const moveTxns = months.flatMap((month) =>
  spec.moves.flatMap((move) =>
    transferPair(move.from, move.to, move.amount, dayIn(month, move.day), `move:${move.to}:${month}`, null)
  )
)

const savingTxns = categories.flatMap((category) =>
  [category.saving].flatMap((saving) =>
    saving === undefined
      ? []
      : months.flatMap((month) =>
          transferPair(
            spec.pay.account,
            saving.to,
            category.monthly ?? 0,
            dayIn(month, saving.day),
            `save:${category.name}:${month}`,
            category.name
          )
        )
  )
)

const txns = [...billTxns, ...spendTxns, ...payTxns, ...moveTxns, ...savingTxns]
  .filter(happened)
  .toSorted((a, b) => a.date.localeCompare(b.date))

const sumWhere = (pick: (txn: Txn) => boolean) => txns.filter(pick).reduce((sum, txn) => sum + txn.amount, 0)

const opening = new Map(
  spec.accounts.map((account) => [
    account.name,
    milli(account.balance) - sumWhere((txn) => txn.account === account.name)
  ])
)

const leavesHolding = (txn: Txn, holds: ReadonlyArray<string>) => {
  if (!holds.includes(txn.account)) return false

  if (txn.transferTo === null) return false

  return !holds.includes(txn.transferTo)
}

const heldIn = (month: string, category: Category) =>
  sumWhere((txn) => txn.date.startsWith(month) && leavesHolding(txn, category.holds ?? []))

const activityOf = (month: string, name: string) =>
  sumWhere((txn) => txn.date.startsWith(month) && txn.category === name)

const budgetedOf = (month: string, category: Category): number => {
  if (category.holds !== undefined) return heldIn(month, category)

  if (category.buffer === true) return 0

  return milli(category.monthly ?? 0)
}

const carryOf = (category: Category): number =>
  category.holds === undefined ? 0 : category.holds.reduce((sum, name) => sum + (opening.get(name) ?? 0), 0)

const cashEnd = spec.accounts
  .filter((account) => account.onBudget)
  .reduce((sum, account) => sum + milli(account.balance), 0)

const balanceAt = (category: Category, through: string) =>
  carryOf(category) +
  months
    .filter((month) => month <= through)
    .reduce((sum, month) => sum + budgetedOf(month, category) + activityOf(month, category.name), 0)

const others = categories
  .filter((category) => category.buffer !== true)
  .reduce((sum, category) => sum + balanceAt(category, thisMonth), 0)

const bufferFirst = cashEnd - others - milli(spec.readyToAssign)

const budgeted = (month: string, category: Category) =>
  category.buffer === true ? (month === months[0] ? bufferFirst : 0) : budgetedOf(month, category)

const planId = idOf("plan")

const template = {
  account: {
    direct_import_linked: false,
    direct_import_in_error: false,
    last_reconciled_at: null,
    debt_original_balance: null,
    debt_interest_rates: {},
    debt_minimum_payments: {},
    debt_escrow_amounts: {}
  },
  group: {},
  category: {
    original_category_group_id: null,
    goal_cadence_frequency: null,
    goal_creation_month: null,
    goal_percentage_complete: null,
    goal_months_to_budget: null,
    goal_under_funded: null,
    goal_under_funded_formatted: null,
    goal_under_funded_currency: null,
    goal_overall_funded: null,
    goal_overall_funded_formatted: null,
    goal_overall_funded_currency: null,
    goal_overall_left: null,
    goal_overall_left_formatted: null,
    goal_overall_left_currency: null,
    goal_snoozed_at: null
  },
  txn: {},
  scheduled: {},
  summary: {}
}

const planTemplate = {
  last_modified_on: `${spec.today}T12:00:00.000Z`,
  date_format: { format: "YYYY-MM-DD" },
  currency_format: {
    iso_code: "CAD",
    example_format: "123,456.78",
    decimal_digits: 2,
    decimal_separator: ".",
    symbol_first: true,
    group_separator: ",",
    currency_symbol: "$",
    display_symbol: true
  }
}

const accountId = (name: string) => idOf(`account:${name}`)
const payeeId = (name: string) => idOf(`payee:${name}`)
const groupId = (name: string) => idOf(`group:${name}`)
const categoryId = (name: string) => idOf(`category:${name}`)

const amountFields = (prefix: string, value: number) => ({
  [prefix]: value,
  [`${prefix}_formatted`]: money(value).formatted,
  [`${prefix}_currency`]: money(value).currency
})

const accountsOut = spec.accounts.map((account) => ({
  ...template.account,
  id: accountId(account.name),
  name: account.name,
  type: account.type,
  on_budget: account.onBudget,
  closed: false,
  note: null,
  ...amountFields("balance", milli(account.balance)),
  ...amountFields("cleared_balance", milli(account.balance)),
  ...amountFields("uncleared_balance", 0),
  transfer_payee_id: payeeId(`Transfer : ${account.name}`),
  deleted: false
}))

const internal = [
  { name: "Inflow: Ready to Assign", group: "Internal Master Category" },
  { name: "Uncategorized", group: "Internal Master Category" }
]

const goalFields = (category: Category & { readonly group: string }) => {
  if (category.goal !== undefined)
    return {
      goal_type: "TB",
      goal_target: milli(category.goal),
      goal_cadence: null,
      goal_day: null,
      goal_needs_whole_amount: null
    }

  if (category.monthly === undefined || category.holds !== undefined || category.buffer === true)
    return { goal_type: null, goal_target: 0, goal_cadence: null, goal_day: null, goal_needs_whole_amount: null }

  return {
    goal_type: "NEED",
    goal_target: milli(category.monthly),
    goal_cadence: 1,
    goal_day: category.bill?.day ?? null,
    goal_needs_whole_amount: true
  }
}

const categoryOut = (category: Category & { readonly group: string }, month: string) => {
  const goal = goalFields(category)

  return {
    ...template.category,
    id: categoryId(category.name),
    category_group_id: groupId(category.group),
    category_group_name: category.group,
    name: category.name,
    hidden: false,
    internal: false,
    note: null,
    ...amountFields("budgeted", budgeted(month, category)),
    ...amountFields("activity", activityOf(month, category.name)),
    ...amountFields("balance", balanceAt(category, month) + (category.buffer === true ? bufferFirst : 0)),
    ...goal,
    ...amountFields("goal_target", goal.goal_target),
    goal_target_month: null,
    goal_target_date: null,
    deleted: false
  }
}

const internalOut = (entry: { readonly name: string; readonly group: string }) => ({
  ...template.category,
  id: categoryId(entry.name),
  category_group_id: groupId(entry.group),
  category_group_name: entry.group,
  name: entry.name,
  hidden: false,
  internal: true,
  note: null,
  ...amountFields("budgeted", 0),
  ...amountFields("activity", 0),
  ...amountFields("balance", 0),
  goal_type: null,
  goal_needs_whole_amount: null,
  goal_day: null,
  goal_cadence: null,
  ...amountFields("goal_target", 0),
  goal_target_month: null,
  goal_target_date: null,
  deleted: false
})

const groupsOut = [
  { name: "Internal Master Category", internal: true, categories: internal.map(internalOut) },
  { name: "Credit Card Payments", internal: true, categories: [] },
  ...spec.groups.map((group) => ({
    name: group.name,
    internal: false,
    categories: categories
      .filter((category) => category.group === group.name)
      .map((category) => categoryOut(category, thisMonth))
  })),
  { name: "Hidden Categories", internal: true, categories: [] }
].map((group) => ({
  ...template.group,
  id: groupId(group.name),
  name: group.name,
  hidden: false,
  internal: group.internal,
  deleted: false,
  categories: group.categories
}))

const readyAt = (month: string) =>
  spec.accounts
    .filter((account) => account.onBudget)
    .reduce(
      (sum, account) =>
        sum +
        (opening.get(account.name) ?? 0) +
        sumWhere((txn) => txn.account === account.name && txn.date.slice(0, 7) <= month),
      0
    ) -
  categories.reduce(
    (sum, category) => sum + balanceAt(category, month) + (category.buffer === true ? bufferFirst : 0),
    0
  )

const monthDetail = (month: string) => {
  const income = sumWhere((txn) => txn.date.startsWith(month) && txn.category === "Inflow: Ready to Assign")
  const assigned = categories.reduce((sum, category) => sum + budgeted(month, category), 0)
  const activity = categories.reduce((sum, category) => sum + activityOf(month, category.name), 0)

  return {
    ...template.summary,
    month: `${month}-01`,
    note: null,
    ...amountFields("income", income),
    ...amountFields("budgeted", assigned),
    ...amountFields("activity", activity),
    ...amountFields("to_be_budgeted", readyAt(month)),
    age_of_money: 40,
    deleted: false
  }
}

const payeeNames = [
  ...new Set([
    ...txns.map((txn) => txn.payee),
    "Starting Balance",
    "Manual Balance Adjustment",
    "Reconciliation Balance Adjustment"
  ])
]

const payeesOut = [
  ...payeeNames
    .filter((name) => !name.startsWith("Transfer : "))
    .map((name) => ({ id: payeeId(name), name, transfer_account_id: null, deleted: false })),
  ...spec.accounts.map((account) => ({
    id: payeeId(`Transfer : ${account.name}`),
    name: `Transfer : ${account.name}`,
    transfer_account_id: accountId(account.name),
    deleted: false
  }))
]

const txnOut = (txn: Txn) => ({
  ...template.txn,
  id: idOf(`txn:${txn.key}`),
  date: txn.date,
  ...amountFields("amount", txn.amount),
  memo: null,
  cleared: "cleared",
  approved: true,
  flag_color: null,
  flag_name: null,
  account_id: accountId(txn.account),
  account_name: txn.account,
  payee_id: payeeId(txn.payee),
  payee_name: txn.payee,
  category_id: txn.category === null ? null : categoryId(txn.category),
  category_name: txn.category,
  transfer_account_id: txn.transferTo === null ? null : accountId(txn.transferTo),
  transfer_transaction_id:
    txn.transferTo === null
      ? null
      : idOf(`txn:${txn.key.endsWith(":out") ? txn.key.replace(/:out$/, ":in") : txn.key.replace(/:in$/, ":out")}`),
  matched_transaction_id: null,
  import_id: null,
  import_payee_name: null,
  import_payee_name_original: null,
  debt_transaction_type: null,
  deleted: false,
  subtransactions: []
})

const after = months.at(-1) ?? thisMonth

const nextDate = (day: number) => {
  const here = dayIn(after, day)

  return here > spec.today ? here : dayIn(nextMonth(after), day)
}

const scheduledOut = [
  ...categories
    .flatMap((category) => (category.bill === undefined ? [] : [{ category, bill: category.bill }]))
    .map(({ category, bill }) => {
      const next = nextDate(bill.day)

      return {
        ...template.scheduled,
        id: idOf(`scheduled:${category.name}`),
        date_first: dayIn(spec.start, bill.day),
        date_next: next,
        frequency: "monthly",
        ...amountFields("amount", -milli(category.monthly ?? 0)),
        memo: null,
        flag_color: null,
        flag_name: null,
        account_id: accountId(bill.account),
        account_name: bill.account,
        payee_id: payeeId(bill.payee),
        payee_name: bill.payee,
        category_id: categoryId(category.name),
        category_name: category.name,
        transfer_account_id: null,
        deleted: false,
        subtransactions: []
      }
    }),
  ...spec.pay.days.map((day) => ({
    ...template.scheduled,
    id: idOf(`scheduled:pay:${day}`),
    date_first: dayIn(spec.start, day),
    date_next: nextDate(day),
    frequency: "monthly",
    ...amountFields("amount", milli(spec.pay.amount)),
    memo: null,
    flag_color: null,
    flag_name: null,
    account_id: accountId(spec.pay.account),
    account_name: spec.pay.account,
    payee_id: payeeId(spec.pay.payee),
    payee_name: spec.pay.payee,
    category_id: categoryId("Inflow: Ready to Assign"),
    category_name: "Inflow: Ready to Assign",
    transfer_account_id: null,
    deleted: false,
    subtransactions: []
  }))
]

const plan = {
  ...planTemplate,
  id: planId,
  name: spec.planName,
  first_month: `${spec.start}-01`,
  last_month: `${nextMonth(thisMonth)}-01`
}

const allCategories = (month: string) => [
  ...internal.map(internalOut),
  ...categories.map((category) => categoryOut(category, month))
]

mkdirSync(outDir, { recursive: true })

const write = (name: string, data: unknown) =>
  Bun.write(`${outDir}/${name}.json`, `${JSON.stringify({ data }, null, 2)}\n`)

await Promise.all([
  write("plans", { plans: [plan], default_plan: null }),
  write("categories", { category_groups: groupsOut, server_knowledge: 1 }),
  write("accounts", { accounts: accountsOut, server_knowledge: 1 }),
  write("month-current", { month: { ...monthDetail(thisMonth), categories: allCategories(thisMonth) } }),
  write("months", { months: months.map(monthDetail), server_knowledge: 1 }),
  write("scheduled_transactions", { scheduled_transactions: scheduledOut, server_knowledge: 1 }),
  write("transactions", { transactions: txns.map(txnOut), server_knowledge: 1 }),
  write("payees", { payees: payeesOut, server_knowledge: 1 }),
  ...months.map((month) =>
    write(`month-${month}-01`, { month: { ...monthDetail(month), categories: allCategories(month) } })
  )
])

const negative = spec.accounts.filter((account) => (opening.get(account.name) ?? 0) < 0).map((account) => account.name)

console.log(
  `sample plan: ${txns.length} transactions over ${months.join(", ")}; Ready to Assign ${money(readyAt(thisMonth)).formatted}; emergency buffer ${money(bufferFirst).formatted}${negative.length === 0 ? "" : `; NEGATIVE opening: ${negative.join(", ")}`}`
)
