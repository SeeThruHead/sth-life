import { Schema } from "effect"
import { Toolkit } from "effect/ai"
import { RpcGroup } from "effect/rpc"
import * as Action from "@sth-life/framework/Action.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { AccountId, CategoryId, PayeeId, ScheduledTransactionId, TransactionId } from "../../kernel/Ids.ts"
import { Month } from "../../kernel/Month.ts"
import {
  Repeat,
  Schedule,
  ScheduleNotFound,
  ScheduleNotInFuture,
  Upcoming
} from "../../domains/transactions/Schedule.ts"
import { Milliunits } from "../../kernel/Money.ts"
import { AutoAssign as AutoAssignKind } from "../../domains/transactions/BudgetMonth.ts"
import { AccountClosed, AccountNotFound } from "../../domains/configuration/Account.ts"
import { BeforeBudget, NoBudget } from "../../domains/configuration/Budget.ts"
import { CategoryNotFound } from "../../domains/configuration/Category.ts"
import {
  Placement,
  Recorded,
  SplitUnbalanced,
  TrackedNotBudgeted,
  TransferAmount,
  TransferSideChanged,
  TransferToItself,
  TransferWithinBudget
} from "../../domains/transactions/Ledger.ts"
import {
  Flag,
  Memo,
  PayeeEntry,
  PayeeExists,
  PayeeInput,
  PayeeNotFound,
  ReconcileMismatch,
  TransactionNotFound,
  adjustmentPayee
} from "../../domains/transactions/Transaction.ts"
import { Domain, PayeeIcon } from "../../domains/transactions/QuickEntry.ts"

const amounts =
  "Amounts are whole milliunits: $12.34 is 12340; money out of an account is negative, money in is positive. Dates are YYYY-MM-DD."

const placements =
  'placement says where the money goes in the budget: { _tag: "Category", categoryId } for spending or a refund, { _tag: "ReadyToAssign" } for income, { _tag: "None" } for an account that is only tracked, or { _tag: "Split", lines: [{ to, amount, memo }] } where to is a Category or ReadyToAssign and the line amounts add up to the amount.'

export const ListPayees = Action.query("ListPayees", {
  description: "The payees, by name. search keeps the ones whose name contains it.",
  input: { search: Schema.optionalKey(Schema.String) },
  success: Schema.Array(PayeeEntry),
  error: Schema.Never
})

export const AddPayee = Action.command("AddPayee", {
  description:
    "Add a payee. If one with the same name already exists (ignoring case, punctuation and store numbers), that one is returned instead.",
  input: { name: PayeeInput },
  success: PayeeEntry,
  error: Schema.Never
})

export const RenamePayee = Action.command("RenamePayee", {
  description: "Rename a payee. Its transactions keep it.",
  input: { payeeId: PayeeId, name: PayeeInput },
  success: PayeeEntry,
  error: Schema.Union([PayeeNotFound, PayeeExists])
})

export const RecordTransaction = Action.command("RecordTransaction", {
  description: `Record a transaction in an open account (a tracking account takes only placement None), approved; cleared says whether it has cleared the bank, and without it the budget's default for entered transactions applies (cleared unless SetEnteredCleared changed it). payeeId is optional (use AddPayee or ListPayees first). ${placements} ${amounts}`,
  input: {
    accountId: AccountId,
    date: Day,
    amount: Milliunits,
    placement: Placement,
    payeeId: Schema.optionalKey(PayeeId),
    memo: Schema.optionalKey(Memo),
    cleared: Schema.optionalKey(Schema.Boolean)
  },
  success: Recorded,
  error: Schema.Union([
    NoBudget,
    BeforeBudget,
    AccountNotFound,
    AccountClosed,
    CategoryNotFound,
    PayeeNotFound,
    SplitUnbalanced,
    TrackedNotBudgeted
  ])
})

export const ListTransactions = Action.query("ListTransactions", {
  description: `Transactions by date, optionally for one account and between two dates (inclusive). ${amounts}`,
  input: {
    accountId: Schema.optionalKey(AccountId),
    from: Schema.optionalKey(Day),
    through: Schema.optionalKey(Day)
  },
  success: Schema.Array(Recorded),
  error: Schema.Never
})

export const DeleteTransactions = Action.command("DeleteTransactions", {
  description: "Delete transactions. Nothing is deleted if any of them doesn't exist.",
  input: { transactionIds: Schema.NonEmptyArray(TransactionId) },
  success: Schema.Void,
  error: TransactionNotFound
})

export const EditTransaction = Action.command("EditTransaction", {
  description: `Change a transaction: any of date, payeeId (null clears it), amount, memo and placement; what you leave out stays. The result must pass the same checks as RecordTransaction; one side of a transfer keeps its direction and a non-zero amount, and a transfer between two budget accounts takes no placement. ${placements} ${amounts}`,
  input: {
    transactionId: TransactionId,
    date: Schema.optionalKey(Day),
    payeeId: Schema.optionalKey(Schema.NullOr(PayeeId)),
    amount: Schema.optionalKey(Milliunits),
    memo: Schema.optionalKey(Memo),
    placement: Schema.optionalKey(Placement)
  },
  success: Recorded,
  error: Schema.Union([
    TransactionNotFound,
    NoBudget,
    BeforeBudget,
    AccountNotFound,
    AccountClosed,
    CategoryNotFound,
    PayeeNotFound,
    SplitUnbalanced,
    TrackedNotBudgeted,
    TransferSideChanged,
    TransferWithinBudget
  ])
})

export const ClearTransactions = Action.command("ClearTransactions", {
  description:
    "Mark transactions cleared (they appear on the bank statement) or, with cleared false, uncleared. Reconciled ones stay reconciled. Nothing changes if any of them doesn't exist.",
  input: { transactionIds: Schema.NonEmptyArray(TransactionId), cleared: Schema.Boolean },
  success: Schema.Void,
  error: TransactionNotFound
})

export const ApproveTransactions = Action.command("ApproveTransactions", {
  description: "Approve transactions that were entered for you (scheduled or imported) after checking them.",
  input: { transactionIds: Schema.NonEmptyArray(TransactionId) },
  success: Schema.Void,
  error: TransactionNotFound
})

export const FlagTransactions = Action.command("FlagTransactions", {
  description: "Flag transactions with a colour (red, orange, yellow, green, blue, purple), or none to clear the flag.",
  input: { transactionIds: Schema.NonEmptyArray(TransactionId), flag: Flag },
  success: Schema.Void,
  error: TransactionNotFound
})

export const Transferred = Schema.Struct({ out: TransactionId, in: TransactionId })

export const RecordTransfer = Action.command("RecordTransfer", {
  description: `Move money from one open account to another: amount (more than zero) leaves from and arrives in to, as a pair of linked transactions. Between two budget accounts or two tracking accounts no placement is given. Between a budget account and a tracking account, placement says where the budget side goes (a Category for a payment to a loan, for example). ${amounts}`,
  input: {
    from: AccountId,
    to: AccountId,
    date: Day,
    amount: TransferAmount,
    memo: Schema.optionalKey(Memo),
    placement: Schema.optionalKey(Placement)
  },
  success: Transferred,
  error: Schema.Union([
    NoBudget,
    BeforeBudget,
    AccountNotFound,
    AccountClosed,
    CategoryNotFound,
    TransferToItself,
    TransferWithinBudget
  ])
})

export const ScheduleTransaction = Action.command("ScheduleTransaction", {
  description: `Save a transaction that repeats (or happens once, later) as a schedule in an open account. start is after today. It waits on its next date and changes no balance until it is entered, which happens at midnight in the owner's time zone on each date it is due. repeat is { _tag: "Once" }, { _tag: "Days" | "Weeks" | "Months", every } or { _tag: "TwiceAMonth", first, second }; a yearly schedule is Months every 12. ends is the last date it may run. ${placements} ${amounts}`,
  input: {
    accountId: AccountId,
    start: Day,
    amount: Milliunits,
    placement: Placement,
    repeat: Repeat,
    payeeId: Schema.optionalKey(PayeeId),
    memo: Schema.optionalKey(Memo),
    flag: Schema.optionalKey(Flag),
    ends: Schema.optionalKey(Day)
  },
  success: Schedule,
  error: Schema.Union([
    ScheduleNotInFuture,
    NoBudget,
    BeforeBudget,
    AccountNotFound,
    AccountClosed,
    CategoryNotFound,
    PayeeNotFound,
    SplitUnbalanced,
    TrackedNotBudgeted
  ])
})

export const ListScheduled = Action.query("ListScheduled", {
  description:
    "The schedules still to come, soonest first, each with the date it next runs; accountId keeps one account's.",
  input: { accountId: Schema.optionalKey(AccountId) },
  success: Schema.Array(Upcoming),
  error: Schema.Never
})

export const EnterScheduled = Action.command("EnterScheduled", {
  description:
    "Enter a schedule's next transaction now (dated today, or its own date if that has passed); the schedule moves on to the date after.",
  input: { scheduleId: ScheduledTransactionId },
  success: Recorded,
  error: ScheduleNotFound
})

export const ReconcileAccount = Action.command("ReconcileAccount", {
  description: `Reconcile an open account against the bank: balance is what the bank shows today. When it matches the cleared balance, every cleared transaction up to today is reconciled and locked. When it differs, the call fails with the difference unless adjust is true, which records a "${adjustmentPayee}" for the difference (to Ready to Assign on a budget account) and then reconciles. ${amounts}`,
  input: { accountId: AccountId, balance: Milliunits, adjust: Schema.optionalKey(Schema.Boolean) },
  success: Schema.Struct({ on: Day, adjustment: Schema.NullOr(Recorded) }),
  error: Schema.Union([AccountNotFound, AccountClosed, ReconcileMismatch])
})

export const AutoAssign = Action.command("AutoAssign", {
  description: `Assign a month's categories the way YNAB's Auto-Assign does, as one change. kind is "underfunded" (up to each target), "assignedLastMonth", "spentLastMonth", "resetAssigned" (to 0 assigned) or "resetAvailable" (assigned set so available is 0). categoryIds limits it to those categories; an empty list means every category. Returns the assignments it set. ${amounts}`,
  input: { month: Month, kind: AutoAssignKind, categoryIds: Schema.Array(CategoryId) },
  success: Schema.Array(Schema.Struct({ categoryId: CategoryId, amount: Milliunits })),
  error: Schema.Union([NoBudget, BeforeBudget])
})

export const PinPayee = Action.command("PinPayee", {
  description:
    "Pin a payee to the front of the quick entry grid on the phone. position orders the pinned payees (smaller first); without it the payee goes after the last pinned one. Pinning a pinned payee moves it.",
  input: { payeeId: PayeeId, position: Schema.optionalKey(Schema.Finite) },
  success: Schema.Void,
  error: PayeeNotFound
})

export const UnpinPayee = Action.command("UnpinPayee", {
  description:
    "Take a payee off the front of the quick entry grid; it still shows there while it's one of the most used.",
  input: { payeeId: PayeeId },
  success: Schema.Void,
  error: PayeeNotFound
})

export const SetPayeeIcon = Action.command("SetPayeeIcon", {
  description:
    'Choose how a payee looks in the quick entry grid: { _tag: "Site", domain } shows that website\'s own icon once fetched (FetchSiteIcons), { _tag: "Emoji", emoji } shows an emoji, and null goes back to the default (a known site\'s icon for well known payees, otherwise initials).',
  input: { payeeId: PayeeId, icon: Schema.NullOr(PayeeIcon) },
  success: Schema.Void,
  error: PayeeNotFound
})

export const FetchSiteIcons = Action.command("FetchSiteIcons", {
  description:
    "Fetch each website's own icon (only that website is contacted) and keep it for the payees that use it. Sites whose icon is already kept are skipped; the icons arrive in the background.",
  input: { domains: Schema.Array(Domain) },
  success: Schema.Void,
  error: Schema.Never
})

export const TransactionsApi = RpcGroup.make(
  ListPayees.rpc,
  AddPayee.rpc,
  RenamePayee.rpc,
  RecordTransaction.rpc,
  ListTransactions.rpc,
  DeleteTransactions.rpc,
  EditTransaction.rpc,
  ClearTransactions.rpc,
  ApproveTransactions.rpc,
  FlagTransactions.rpc,
  RecordTransfer.rpc,
  ScheduleTransaction.rpc,
  ListScheduled.rpc,
  EnterScheduled.rpc,
  ReconcileAccount.rpc,
  AutoAssign.rpc,
  PinPayee.rpc,
  UnpinPayee.rpc,
  SetPayeeIcon.rpc,
  FetchSiteIcons.rpc
)

export const TransactionsTools = Toolkit.make(
  ListPayees.tool,
  AddPayee.tool,
  RenamePayee.tool,
  RecordTransaction.tool,
  ListTransactions.tool,
  DeleteTransactions.tool,
  EditTransaction.tool,
  ClearTransactions.tool,
  ApproveTransactions.tool,
  FlagTransactions.tool,
  RecordTransfer.tool,
  ScheduleTransaction.tool,
  ListScheduled.tool,
  EnterScheduled.tool,
  ReconcileAccount.tool,
  AutoAssign.tool,
  PinPayee.tool,
  UnpinPayee.tool,
  SetPayeeIcon.tool,
  FetchSiteIcons.tool
)
