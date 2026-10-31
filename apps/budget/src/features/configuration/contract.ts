import { Schema } from "effect"
import { Toolkit } from "effect/ai"
import { RpcGroup } from "effect/rpc"
import * as Action from "@sth-life/framework/Action.ts"
import { CategoryGroupId, CategoryId } from "../../kernel/Ids.ts"
import { Milliunits } from "../../kernel/Money.ts"
import { Month } from "../../kernel/Month.ts"
import { Account, AccountKind, AccountNameInput } from "../../domains/configuration/Account.ts"
import { BudgetExists, BudgetNameInput, BudgetSetup, Currency, NoBudget } from "../../domains/configuration/Budget.ts"
import {
  CategoryEntry,
  CategoryNameInput,
  CategoryNotFound,
  GroupEntry,
  GroupNameInput,
  GroupNotFound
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

export const ConfigurationApi = RpcGroup.make(
  GetBudget.rpc,
  CreateBudget.rpc,
  OpenAccount.rpc,
  AddGroup.rpc,
  AddCategory.rpc,
  RenameCategory.rpc,
  SetCategoryHidden.rpc
)

export const ConfigurationTools = Toolkit.make(
  GetBudget.tool,
  CreateBudget.tool,
  OpenAccount.tool,
  AddGroup.tool,
  AddCategory.tool,
  RenameCategory.tool,
  SetCategoryHidden.tool
)
