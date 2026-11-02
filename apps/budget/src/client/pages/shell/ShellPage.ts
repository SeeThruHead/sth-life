import { Option } from "effect"
import type { Html, HtmlBuilder } from "foldkit/html"
import { defineView } from "foldkit/submodel"
import { accountTypeFrom, accountTypes, groupAccounts } from "../../../domains/configuration/Account.ts"
import type { Account } from "../../../domains/configuration/Account.ts"
import { balancesOf } from "../../../domains/transactions/Transaction.ts"
import type { Transaction } from "../../../domains/transactions/Transaction.ts"
import type { BudgetList } from "../../../features/budgets/contract.ts"
import { milliunits } from "../../../kernel/Money.ts"
import { AddAccountForm } from "../../components/accounts/AddAccountForm.ts"
import { Modal } from "../../components/controls/Modal.ts"
import { Sidebar } from "../../components/layout/Sidebar.ts"
import type { SidebarGroup } from "../../components/layout/Sidebar.ts"
import { money } from "../../lib/format.ts"
import { FocusFirstField } from "./mounts.ts"
import { Message } from "./update.ts"
import type { AccountGroup, Destination, Model } from "./update.ts"

export type ShellProps = {
  readonly budgetName: string
  readonly budgets: BudgetList
  readonly accounts: ReadonlyArray<Account>
  readonly transactions: ReadonlyArray<Transaction>
  readonly at: Destination
  readonly ui: Model
  readonly phone?: boolean
}

const go = (destination: Destination) => Message.Chose({ destination })

const isAt = (at: Destination, destination: Destination): boolean => {
  if (at._tag !== "Account" || destination._tag !== "Account") return at._tag === destination._tag

  return at.accountId === destination.accountId
}

const groupOf = (
  props: ShellProps,
  key: AccountGroup,
  label: string,
  accounts: ReadonlyArray<Account>
): ReadonlyArray<SidebarGroup<Message>> => {
  if (accounts.length === 0) return []
  const rows = accounts.map((account) => ({ account, balance: balancesOf(props.transactions, account.id).working }))

  return [
    {
      label,
      total: money(milliunits(rows.reduce((total, row) => total + row.balance, 0))),
      collapsed: props.ui.collapsed.includes(key),
      onToggle: Message.ToggledGroup({ group: key }),
      accounts: rows.map((row) => ({
        name: row.account.name,
        balance: money(row.balance),
        negative: row.balance < 0,
        active: isAt(props.at, { _tag: "Account", accountId: row.account.id }),
        onPress: go({ _tag: "Account", accountId: row.account.id })
      }))
    }
  ]
}

const addAccount = (props: ShellProps, h: HtmlBuilder<Message>): ReadonlyArray<Html> =>
  Option.match(props.ui.adding, {
    onNone: () => [],
    onSome: (draft) => [
      Modal(h, {
        title: "Add Account",
        onClose: Message.ClosedAddAccount(),
        focus: FocusFirstField(),
        children: [
          AddAccountForm(h, {
            name: draft.name,
            balance: draft.balance,
            type: draft.type,
            types: accountTypes,
            onType: (value) => Message.ChoseType({ type: accountTypeFrom(value) }),
            onName: (text) => Message.ChangedName({ text }),
            onLeaveName: Message.LeftName(),
            onBalance: (text) => Message.ChangedBalance({ text }),
            onLeaveBalance: Message.LeftBalance(),
            onSubmit: Message.SubmittedAccount()
          })
        ]
      })
    ]
  })

export const sidebar = (props: ShellProps, h: HtmlBuilder<Message>): Html => {
  const groups = groupAccounts(props.accounts)

  return Sidebar(h, {
    budgetName: props.budgetName,
    switcher: {
      open: props.ui.switching,
      budgets: props.budgets.budgets.map((budget) => ({
        name: budget.name ?? "Not started yet",
        current: budget.id === props.budgets.open,
        onPress: Message.ChoseBudget({ budgetId: budget.id })
      })),
      onToggle: Message.ToggledSwitcher(),
      onNew: Message.PressedNewBudget()
    },
    phone: props.phone === true,
    links: [
      ...(props.phone === true
        ? []
        : [
            {
              label: "Budget",
              icon: "layoutGrid" as const,
              active: isAt(props.at, { _tag: "Budget" }),
              onPress: go({ _tag: "Budget" })
            }
          ]),
      ...(props.phone === true
        ? []
        : [
            {
              label: "Reports",
              icon: "chartLine" as const,
              active: isAt(props.at, { _tag: "Reports" }),
              onPress: go({ _tag: "Reports" })
            }
          ]),
      {
        label: "All Accounts",
        icon: "list",
        active: isAt(props.at, { _tag: "Accounts" }),
        onPress: go({ _tag: "Accounts" })
      }
    ],
    groups: [
      ...groupOf(props, "cash", "Cash", groups.cash),
      ...groupOf(props, "tracking", "Tracking", groups.tracking),
      ...groupOf(props, "closed", "Closed", groups.closed)
    ],
    onAddAccount: Message.OpenedAddAccount(),
    footer:
      props.phone === true
        ? []
        : [
            {
              label: "Settings",
              icon: "settings",
              active: isAt(props.at, { _tag: "Settings" }),
              onPress: go({ _tag: "Settings" })
            }
          ],
    overlay: addAccount(props, h)
  })
}

export const view = defineView<ShellProps, Message>((props, h) => sidebar(props, h))
