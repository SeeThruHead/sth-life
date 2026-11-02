import { Schema } from "effect"
import { Toolkit } from "effect/ai"
import { RpcGroup } from "effect/rpc"
import * as Action from "@sth-life/framework/Action.ts"
import { AccountId, CategoryGroupId, CategoryId } from "../../kernel/Ids.ts"
import { Milliunits } from "../../kernel/Money.ts"
import { Month } from "../../kernel/Month.ts"
import {
  Account,
  AccountClosed,
  AccountKind,
  AccountNameInput,
  AccountNotEmpty,
  AccountNotFound
} from "../../domains/configuration/Account.ts"
import { BudgetExists, BudgetNameInput, BudgetSetup, Currency, NoBudget } from "../../domains/configuration/Budget.ts"
import {
  CategoryEntry,
  CategoryNameInput,
  CategoryNotFound,
  GroupEntry,
  GroupNameInput,
  GroupNotFound,
  Target
} from "../../domains/configuration/Category.ts"

export const GetBudget = Action.query("GetBudget", {
  description:
    "The budget's setup: its name, currency and first month, its open accounts (on budget or tracking), and the category groups in order with their categories. withHidden adds closed accounts and hidden groups and categories.",
  input: { withHidden: Schema.optionalKey(Schema.Boolean) },
  success: BudgetSetup,
  error: NoBudget
})

export const CreateBudget = Action.command("CreateBudget", {
  description:
    "Start the budget. There is one budget per person, in one currency fixed now (CAD unless given, as a three-letter code). firstMonth (YYYY-MM) is the first month budgeted and defaults to this month.",
  input: { name: BudgetNameInput, currency: Schema.optionalKey(Currency), firstMonth: Schema.optionalKey(Month) },
  success: BudgetSetup,
  error: BudgetExists
})

export const SetEnteredCleared = Action.command("SetEnteredCleared", {
  description:
    "Choose whether a transaction recorded without saying cleared starts cleared (cleared: true, the default for a new budget) or uncleared. Transactions copied from YNAB and scheduled ones entered on their date are not affected.",
  input: { cleared: Schema.Boolean },
  success: Schema.Void,
  error: NoBudget
})

export const OpenAccount = Action.command("OpenAccount", {
  description:
    "Open an account. kind is checking, savings, credit_card, cash or other. onBudget says whether its money is budgeted (true for everyday accounts) or only tracked (false, for investments and loans). balance (milliunits, $12.34 is 12340) is what it holds today: it is recorded as a cleared Starting Balance, to Ready to Assign on the budget and uncategorised on a tracking account.",
  input: {
    name: AccountNameInput,
    kind: AccountKind,
    onBudget: Schema.Boolean,
    balance: Schema.optionalKey(Milliunits)
  },
  success: Account,
  error: NoBudget
})

export const CloseAccount = Action.command("CloseAccount", {
  description:
    "Close an account that holds nothing (its working balance is $0.00). It leaves the open accounts, keeps its history, takes no new transactions and can be reopened.",
  input: { accountId: AccountId },
  success: Account,
  error: Schema.Union([AccountNotFound, AccountClosed, AccountNotEmpty])
})

export const ReopenAccount = Action.command("ReopenAccount", {
  description: "Reopen a closed account so it takes transactions again.",
  input: { accountId: AccountId },
  success: Account,
  error: AccountNotFound
})

export const AddGroup = Action.command("AddGroup", {
  description: "Add a category group at the end of the list.",
  input: { name: GroupNameInput },
  success: GroupEntry,
  error: NoBudget
})

export const AddCategory = Action.command("AddCategory", {
  description: "Add a category at the end of a group.",
  input: { groupId: CategoryGroupId, name: CategoryNameInput },
  success: CategoryEntry,
  error: Schema.Union([NoBudget, GroupNotFound])
})

export const RenameCategory = Action.command("RenameCategory", {
  description: "Rename a category. Its money and history stay with it.",
  input: { categoryId: CategoryId, name: CategoryNameInput },
  success: CategoryEntry,
  error: CategoryNotFound
})

export const SetCategoryHidden = Action.command("SetCategoryHidden", {
  description:
    "Hide a category from the budget (hidden: true) or show it again (hidden: false). Its money, activity and history stay as they are.",
  input: { categoryId: CategoryId, hidden: Schema.Boolean },
  success: CategoryEntry,
  error: CategoryNotFound
})

export const SetTarget = Action.command("SetTarget", {
  description:
    'Set what a category needs, replacing any target it had, or remove its target with target null. A target is { _tag: "Weekly", amount, weekday, next }, { _tag: "Monthly", amount, dueDay, next } (dueDay 0 is the last day), { _tag: "Yearly", amount, date, next } or { _tag: "Custom", amount, behavior }; next is "set_aside" or "refill", behavior is "set_aside", "refill" or "balance". Amounts are whole milliunits ($12.34 is 12340).',
  input: { categoryId: CategoryId, target: Schema.NullOr(Target) },
  success: Schema.Void,
  error: CategoryNotFound
})

export const SnoozeTarget = Action.command("SnoozeTarget", {
  description:
    "Snooze a category's target for a month: that month it asks for nothing, is not underfunded and auto-assign skips it, and from the next month it asks again. month null wakes it. A category has at most one snoozed month.",
  input: { categoryId: CategoryId, month: Schema.NullOr(Month) },
  success: Schema.Void,
  error: CategoryNotFound
})

export const ConfigurationApi = RpcGroup.make(
  GetBudget.rpc,
  CreateBudget.rpc,
  SetEnteredCleared.rpc,
  OpenAccount.rpc,
  CloseAccount.rpc,
  ReopenAccount.rpc,
  AddGroup.rpc,
  AddCategory.rpc,
  RenameCategory.rpc,
  SetCategoryHidden.rpc,
  SetTarget.rpc,
  SnoozeTarget.rpc
)

export const ConfigurationTools = Toolkit.make(
  GetBudget.tool,
  CreateBudget.tool,
  SetEnteredCleared.tool,
  OpenAccount.tool,
  CloseAccount.tool,
  ReopenAccount.tool,
  AddGroup.tool,
  AddCategory.tool,
  RenameCategory.tool,
  SetCategoryHidden.tool,
  SetTarget.tool,
  SnoozeTarget.tool
)
