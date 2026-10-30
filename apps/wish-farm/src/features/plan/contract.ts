import { Schema } from "effect"
import { Toolkit } from "effect/ai"
import { RpcGroup } from "effect/rpc"
import * as Action from "@sth-life/framework/Action.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { ExpenseId, IncomeId, LumpSumId, WishId } from "../../kernel/Ids.ts"
import { Cents, SignedCents } from "../../kernel/Money.ts"
import { Cash } from "../../domains/plan/Events.ts"
import {
  Balance,
  Expense,
  ExpenseCadence,
  ExpenseKind,
  ExpenseName,
  ExpenseNotFound
} from "../../domains/plan/Expense.ts"
import {
  Income,
  IncomeCadence,
  IncomeName,
  IncomeNotFound,
  LumpSum,
  LumpSumName,
  LumpSumNotFound,
  PayLanding,
  PaySchedule
} from "../../domains/plan/Income.ts"
import { ForecastView } from "../../domains/plan/Forecast.ts"
import { PayoffTaken, Wish, WishCost, WishKind, WishName, WishNotFound } from "../../domains/plan/Wish.ts"
import { TaggedPurchase } from "../../domains/plan/Purchase.ts"
import { Allocation } from "../../domains/plan/Allocation.ts"

const cents =
  'Amounts are whole cents: $1,140.00 is 114000. If the person has hidden amounts and names from agents, every amount and name you get back reads "hidden"; you can still act on items by id and order, but when they ask about a particular wish or expense you can\'t identify, tell them to turn off "Hide amounts and names from agents" in Settings or make the change in the app.'

export const PlanView = Schema.Struct({
  today: Day,
  schedule: Schema.NullOr(PaySchedule),
  cash: Schema.NullOr(Cash),
  lumpSums: Schema.Array(LumpSum),
  incomes: Schema.Array(Income),
  expenses: Schema.Array(Expense),
  wishes: Schema.Array(Wish),
  allocation: Allocation,
  unmatched: Schema.Array(TaggedPurchase)
})
export type PlanView = typeof PlanView.Type

export { ForecastView }

export const GetPlan = Action.query("GetPlan", {
  description: `The whole plan: income (and the older pay schedule and lump sums, if any), cash on hand and floor, expenses and wishes in priority order, and today's date. A wish bought early through a purchase tagged "#wf <words>" in YNAB carries bought (when, how much, which category paid); it stays open, putting its share back into that category, until it's paid back. unmatched lists tagged purchases that matched no open wish or more than one; settle them with PickPurchase. ${cents}`,
  input: { withClosed: Schema.optionalKey(Schema.Boolean) },
  success: PlanView,
  error: Schema.Never
})

export const GetForecast = Action.query("GetForecast", {
  description: `Walk the plan forward day by day from today: the day each wish is funded, each debt that ends, deadlines missed, and every day's money movements. months defaults to 36. ${cents}`,
  input: { months: Schema.optionalKey(Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 60 }))) },
  success: ForecastView,
  error: Schema.Never
})

export const SetAllocation = Action.command("SetAllocation", {
  description: `Set how each payday's money is shared once expenses and deadlines are covered: treatShare is the percent that goes to the next treat (the rest goes to the next saving), and borrowLimit is the most the savings side lends to finish a treat that payday instead of the next; savings gets it back the payday after. ${cents}`,
  input: Allocation.fields,
  success: Allocation,
  error: Schema.Never
})

export const SetPaySchedule = Action.command("SetPaySchedule", {
  description: `Set how pay arrives: SemiMonthly (15th and last day), Biweekly from a date, or Monthly on a day; landing dayBefore (paid the day before, or the business day before a weekend date) or onTheDay; and the net amount per cheque from each date. ${cents}`,
  input: PaySchedule.fields,
  success: PaySchedule,
  error: Schema.Never
})

export const AddIncome = Action.command("AddIncome", {
  description: `Add money that comes in: pay, a side income, a refund or a bonus. Cadence is SemiMonthly (15th and last day), Weekly from a date, Biweekly from a date, Monthly on a day, Yearly on a month and day, or Once on a date. landing dayBefore lands it the day before (or the business day before a weekend date); onTheDay lands it on the day (a weekend date still moves to the business day before). startsOn defaults to today. Set replacesPaySchedule when this is the pay that the older single pay schedule described, to drop that schedule in the same step. Set estimate when the amount is an average (tips, shifts, commission), so its paydays read as estimates. ${cents}`,
  input: {
    name: IncomeName,
    cadence: IncomeCadence,
    landing: Schema.optionalKey(PayLanding),
    amount: Cents,
    startsOn: Schema.optionalKey(Day),
    endsOn: Schema.optionalKey(Day),
    replacesPaySchedule: Schema.optionalKey(Schema.Boolean),
    estimate: Schema.optionalKey(Schema.Boolean)
  },
  success: Income,
  error: Schema.Never
})

export const ChangeIncome = Action.command("ChangeIncome", {
  description: `Change an income in place: its name, cadence, landing, end date, and its amount from today on (earlier amounts are kept). Leave out endsOn to clear it. budgetId links it to a budget entry so RefreshFromBudget updates it in place; leave it out to unlink. estimate marks the amount as an average; leave it out for a set amount. ${cents}`,
  input: {
    incomeId: IncomeId,
    name: IncomeName,
    cadence: IncomeCadence,
    landing: PayLanding,
    amount: Cents,
    endsOn: Schema.optionalKey(Day),
    budgetId: Schema.optionalKey(Schema.String),
    estimate: Schema.optionalKey(Schema.Boolean)
  },
  success: Income,
  error: IncomeNotFound
})

export const RemoveIncome = Action.command("RemoveIncome", {
  description: "Remove an income from the plan.",
  input: { incomeId: IncomeId },
  success: Schema.Void,
  error: IncomeNotFound
})

export const CountCash = Action.command("CountCash", {
  description: `Record the cash on hand today and the floor the plan never spends below. ${cents}`,
  input: { cash: SignedCents, floor: Cents },
  success: Cash,
  error: Schema.Never
})

export const AddLumpSum = Action.command("AddLumpSum", {
  description: `Add one-off money on a date, like a tax refund or a bonus. ${cents}`,
  input: { name: LumpSumName, amount: Cents, day: Day },
  success: LumpSum,
  error: Schema.Never
})

export const RemoveLumpSum = Action.command("RemoveLumpSum", {
  description: "Remove a lump sum from the plan.",
  input: { lumpSumId: LumpSumId },
  success: Schema.Void,
  error: LumpSumNotFound
})

const spentFrom =
  "categoryId is the budget category the money is assigned to (for fun money, the category it's spent from, from GetBudgetCategories): keeping YNAB in step sets that category's target to what this expense comes to this month, and refreshes don't count that category's own target again."

export const AddExpense = Action.command("AddExpense", {
  description: `Add a bill, a debt or fun money: its cadence (Monthly on a day, Biweekly from a date, Yearly on a month and day, Once on a date), its amount, when it starts (default today) and optionally when it ends. A debt takes a balance; it stops by itself when paid down. ${spentFrom} ${cents}`,
  input: {
    name: ExpenseName,
    kind: ExpenseKind,
    cadence: ExpenseCadence,
    amount: Cents,
    startsOn: Schema.optionalKey(Day),
    endsOn: Schema.optionalKey(Day),
    balance: Schema.optionalKey(Balance),
    categoryId: Schema.optionalKey(Schema.String)
  },
  success: Expense,
  error: Schema.Never
})

export const ChangeExpense = Action.command("ChangeExpense", {
  description: `Change an expense's name, kind, cadence, end date and debt balance in place, keeping its id so wishes that pay it off still point at it. Leave out endsOn or balance to clear them. budgetId links it to a budget entry so RefreshFromBudget updates it in place; leave it out to unlink. ${spentFrom} Leave categoryId out to unlink it. Amounts change with ChangeExpenseAmount.`,
  input: {
    expenseId: ExpenseId,
    name: ExpenseName,
    kind: ExpenseKind,
    cadence: ExpenseCadence,
    endsOn: Schema.optionalKey(Day),
    balance: Schema.optionalKey(Balance),
    budgetId: Schema.optionalKey(Schema.String),
    categoryId: Schema.optionalKey(Schema.String)
  },
  success: Expense,
  error: ExpenseNotFound
})

export const ChangeExpenseAmount = Action.command("ChangeExpenseAmount", {
  description: `Change what an expense costs from a date on; earlier charges keep the old amount. ${cents}`,
  input: { expenseId: ExpenseId, amount: Cents, from: Day },
  success: Expense,
  error: ExpenseNotFound
})

export const EndExpense = Action.command("EndExpense", {
  description:
    "End an expense on a day (default today), such as a cancelled gym membership; nothing is charged after it.",
  input: { expenseId: ExpenseId, on: Schema.optionalKey(Day) },
  success: Expense,
  error: ExpenseNotFound
})

export const RemoveExpense = Action.command("RemoveExpense", {
  description: "Remove an expense that was entered by mistake. To stop one that really ended, use EndExpense.",
  input: { expenseId: ExpenseId },
  success: Schema.Void,
  error: ExpenseNotFound
})

export const AddWish = Action.command("AddWish", {
  description: `Add a wish to the end of the list: a Fixed cost, or PaysOff a debt (its cost is that debt's balance, and funding it ends the debt's payments). Optionally a deadline, a day it starts on (it gets nothing before then, like next year's FHSA), the wishes it must wait for, and its kind: treat (something to buy) or saving (money put away, a payoff); without one, a payoff is a saving and anything else a treat. ${cents}`,
  input: {
    name: WishName,
    cost: WishCost,
    deadline: Schema.optionalKey(Day),
    startsOn: Schema.optionalKey(Day),
    after: Schema.optionalKey(Schema.Array(WishId)),
    kind: Schema.optionalKey(WishKind)
  },
  success: Wish,
  error: PayoffTaken
})

export const ChangeWish = Action.command("ChangeWish", {
  description: `Change a wish's name, cost, deadline, the day it starts on, the wishes it waits for, or its kind (treat or saving). Only the fields given change; clearDeadline takes its deadline away and clearStartsOn lets it start now. ${cents}`,
  input: {
    wishId: WishId,
    name: Schema.optionalKey(WishName),
    cost: Schema.optionalKey(WishCost),
    deadline: Schema.optionalKey(Day),
    clearDeadline: Schema.optionalKey(Schema.Boolean),
    startsOn: Schema.optionalKey(Day),
    clearStartsOn: Schema.optionalKey(Schema.Boolean),
    after: Schema.optionalKey(Schema.Array(WishId)),
    kind: Schema.optionalKey(WishKind)
  },
  success: Wish,
  error: Schema.Union([WishNotFound, PayoffTaken])
})

export const ReorderWishes = Action.command("ReorderWishes", {
  description:
    "Put wishes in priority order, first funded first. Wishes not named keep their order after the named ones.",
  input: { order: Schema.Array(WishId) },
  success: Schema.Array(Wish),
  error: Schema.Never
})

export const CloseWish = Action.command("CloseWish", {
  description: "Take a wish off the list because it was bought or dropped, on a day (default today).",
  input: { wishId: WishId, outcome: Schema.Literals(["bought", "dropped"]), on: Schema.optionalKey(Day) },
  success: Schema.Void,
  error: WishNotFound
})

export const PickPurchase = Action.command("PickPurchase", {
  description:
    "Say which wish a purchase tagged #wf in YNAB was for, when its words matched no open wish or more than one (GetPlan's unmatched, by lineId). The next RefreshFromBudget counts it as bought for that wish.",
  input: { lineId: Schema.String, wishId: WishId },
  success: Schema.Void,
  error: WishNotFound
})

export const PlanApi = RpcGroup.make(
  GetPlan.rpc,
  GetForecast.rpc,
  SetAllocation.rpc,
  SetPaySchedule.rpc,
  AddIncome.rpc,
  ChangeIncome.rpc,
  RemoveIncome.rpc,
  CountCash.rpc,
  AddLumpSum.rpc,
  RemoveLumpSum.rpc,
  AddExpense.rpc,
  ChangeExpense.rpc,
  ChangeExpenseAmount.rpc,
  EndExpense.rpc,
  RemoveExpense.rpc,
  AddWish.rpc,
  ChangeWish.rpc,
  ReorderWishes.rpc,
  CloseWish.rpc,
  PickPurchase.rpc
)

export const PlanTools = Toolkit.make(
  GetPlan.tool,
  GetForecast.tool,
  SetAllocation.tool,
  SetPaySchedule.tool,
  AddIncome.tool,
  ChangeIncome.tool,
  RemoveIncome.tool,
  CountCash.tool,
  AddLumpSum.tool,
  RemoveLumpSum.tool,
  AddExpense.tool,
  ChangeExpense.tool,
  ChangeExpenseAmount.tool,
  EndExpense.tool,
  RemoveExpense.tool,
  AddWish.tool,
  ChangeWish.tool,
  ReorderWishes.tool,
  CloseWish.tool,
  PickPurchase.tool
)
