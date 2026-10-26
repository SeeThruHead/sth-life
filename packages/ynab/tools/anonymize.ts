const [rawDir, outDir] = Bun.argv.slice(2)
if (rawDir === undefined || outDir === undefined) throw new Error("usage: anonymize <raw dir> <fixtures dir>")

type Json = Record<string, unknown>

const seed = crypto.getRandomValues(new Uint32Array(1))[0] ?? 1
const roll = (key: string): number => Number(Bun.hash(`${seed}:${key}`) % 1_000_000n) / 1_000_000
const money = (key: string, lowDollars: number, highDollars: number, sign: number): number =>
  sign * Math.round((lowDollars + roll(key) * (highDollars - lowDollars)) * 100) * 10

const read = async (name: string): Promise<Json> => Bun.file(`${rawDir}/${name}.json`).json()
const write = (name: string, body: unknown) => Bun.write(`${outDir}/${name}.json`, `${JSON.stringify(body, null, 2)}\n`)
const list = (value: unknown): ReadonlyArray<Json> => (Array.isArray(value) ? value : [])
const field = (value: Json, key: string): unknown => value[key]
const text = (value: Json, key: string): string => String(field(value, key) ?? "")

const kept = new Set([
  "Internal Master Category",
  "Credit Card Payments",
  "Hidden Categories",
  "Inflow: Ready to Assign",
  "Uncategorized"
])

const [plans, categories, accounts, month, scheduled] = await Promise.all(
  ["plans", "categories", "accounts", "month-current", "scheduled_transactions"].map(read)
)
const dataOf = (body: Json | undefined): Json => (body === undefined ? {} : (body["data"] as Json))

const accountList = list(dataOf(accounts)["accounts"])
const accountNames = new Map(
  accountList.map((account, at) => [text(account, "id"), `${text(account, "type")} account ${at + 1}`] as const)
)
const groups = list(dataOf(categories)["category_groups"])
const categoryList = groups.flatMap((group) => list(group["categories"]))
const categoryNames = new Map(
  categoryList.map(
    (category, at) =>
      [text(category, "id"), kept.has(text(category, "name")) ? text(category, "name") : `Category ${at + 1}`] as const
  )
)
const groupNames = new Map(
  groups.map(
    (group, at) => [text(group, "id"), kept.has(text(group, "name")) ? text(group, "name") : `Group ${at + 1}`] as const
  )
)

const goal = (id: string, target: unknown, balance: number, budgeted: number) => {
  if (typeof target !== "number" || target === 0) return {}
  const faked = money(`${id}:goal`, 50, 5000, 1)

  return {
    goal_target: faked,
    goal_overall_funded: Math.max(0, Math.min(balance, faked)),
    goal_under_funded: Math.max(0, faked - budgeted),
    goal_overall_left: Math.max(0, faked - balance),
    goal_percentage_complete: Math.round(100 * Math.min(1, Math.max(0, balance) / faked))
  }
}

const fakeCategory = (category: Json): Json => {
  const id = text(category, "id")
  const budgeted = money(`${id}:budgeted`, 0, 1500, 1)
  const activity = money(`${id}:activity`, 0, 1200, -1)
  const balance = budgeted + activity

  return {
    ...category,
    name: categoryNames.get(id) ?? "Category",
    category_group_name: groupNames.get(text(category, "category_group_id")) ?? field(category, "category_group_name"),
    note: null,
    budgeted,
    activity,
    balance,
    ...goal(id, field(category, "goal_target"), balance, budgeted)
  }
}

const fakeAccount = (account: Json): Json => {
  const id = text(account, "id")
  const cleared = money(`${id}:cleared`, 0, 8000, text(account, "type") === "creditCard" ? -1 : 1)
  const uncleared = money(`${id}:uncleared`, 0, 200, -1)

  return {
    ...account,
    name: accountNames.get(id) ?? "Account",
    note: null,
    cleared_balance: cleared,
    uncleared_balance: uncleared,
    balance: cleared + uncleared
  }
}

const fakeScheduled = (entry: Json): Json => {
  const id = text(entry, "id")
  const sign = Number(field(entry, "amount") ?? 0) < 0 ? -1 : 1
  const subtransactions = list(field(entry, "subtransactions")).map((sub) => ({
    ...sub,
    amount: money(`${text(sub, "id")}:amount`, 5, 400, sign),
    memo: field(sub, "memo") === null ? null : "memo",
    payee_name: field(sub, "payee_name") === null ? null : `Payee ${text(sub, "payee_id").slice(0, 8)}`,
    category_name: categoryNames.get(text(sub, "category_id")) ?? field(sub, "category_name")
  }))
  const amount =
    subtransactions.length > 0
      ? subtransactions.reduce((sum, sub) => sum + Number(sub["amount"]), 0)
      : money(`${id}:amount`, 5, 2500, sign)

  return {
    ...entry,
    amount,
    memo: field(entry, "memo") === null ? null : "memo",
    payee_name: field(entry, "payee_name") === null ? null : `Payee ${text(entry, "payee_id").slice(0, 8)}`,
    account_name: accountNames.get(text(entry, "account_id")) ?? field(entry, "account_name"),
    category_name: categoryNames.get(text(entry, "category_id")) ?? field(entry, "category_name"),
    subtransactions
  }
}

const monthBody = dataOf(month)["month"] as Json
const monthCategories = list(monthBody["categories"]).map(fakeCategory)
const sum = (key: string) => monthCategories.reduce((total, category) => total + Number(category[key] ?? 0), 0)
const income = money("month:income", 4000, 9000, 1)

await Promise.all([
  write("plans", {
    data: {
      ...dataOf(plans),
      plans: list(dataOf(plans)["plans"]).map((plan, at) => ({ ...plan, name: `Test plan ${at + 1}` }))
    }
  }),
  write("accounts", { data: { ...dataOf(accounts), accounts: accountList.map(fakeAccount) } }),
  write("categories", {
    data: {
      ...dataOf(categories),
      category_groups: groups.map((group) => ({
        ...group,
        name: groupNames.get(text(group, "id")) ?? "Group",
        categories: list(group["categories"]).map(fakeCategory)
      }))
    }
  }),
  write("month-current", {
    data: {
      month: {
        ...monthBody,
        note: null,
        income,
        budgeted: sum("budgeted"),
        activity: sum("activity"),
        to_be_budgeted: income - sum("budgeted"),
        categories: monthCategories
      }
    }
  }),
  write("scheduled_transactions", {
    data: {
      ...dataOf(scheduled),
      scheduled_transactions: list(dataOf(scheduled)["scheduled_transactions"]).map(fakeScheduled)
    }
  })
])
