import type { Meta, StoryObj } from "@storybook/react-vite"
import { fn } from "storybook/test"
import { TransactionRegister } from "./TransactionRegister"
import type { TransactionView, AccountView } from "../../types"

const mockAccount: AccountView = {
  id: "acc-1",
  name: "Checking",
  type: "checking",
  closed: false,
  sortOrder: 0,
  note: null,
  balance: 1500,
  clearedBalance: 1200,
  unclearedBalance: 300
}

const mockTransactions: TransactionView[] = [
  {
    id: "tx-1",
    accountId: "acc-1",
    date: "2024-01-15",
    amount: -85.42,
    memo: "Weekly groceries",
    payeeId: "p-1",
    payeeName: "Grocery Store",
    category: "cat-1",
    subCategory: null,
    status: "cleared",
    flag: "none",
    transferTransactionId: null,
    transferAccountId: null,
    approved: true
  },
  {
    id: "tx-2",
    accountId: "acc-1",
    date: "2024-01-16",
    amount: 3500,
    memo: "Paycheck",
    payeeId: "p-2",
    payeeName: "Employer Inc",
    category: "cat-2",
    subCategory: null,
    status: "cleared",
    flag: "none",
    transferTransactionId: null,
    transferAccountId: null,
    approved: true
  },
  {
    id: "tx-3",
    accountId: "acc-1",
    date: "2024-01-17",
    amount: -45.0,
    memo: "Dinner out",
    payeeId: "p-3",
    payeeName: "Restaurant",
    category: "cat-3",
    subCategory: null,
    status: "uncleared",
    flag: "red",
    transferTransactionId: null,
    transferAccountId: null,
    approved: true
  }
]

const categoryOptions = [
  {
    group: "🏠 Monthly Bills",
    items: [
      { value: "cat-1", label: "🛒 Groceries" },
      { value: "cat-3", label: "🍽️ Dining Out" }
    ]
  },
  {
    group: "💰 Income",
    items: [{ value: "cat-2", label: "💰 Salary" }]
  }
]

const meta: Meta<typeof TransactionRegister> = {
  title: "Transactions/TransactionRegister",
  component: TransactionRegister,
  tags: ["autodocs"],
  args: {
    account: mockAccount,
    accounts: [
      { id: "acc-1", name: "Checking" },
      { id: "acc-2", name: "Savings" }
    ],
    categoryOptions,
    payeeNames: ["Grocery Store", "Employer Inc", "Restaurant"],
    onSaveTransaction: fn(),
    onUpdateTransaction: fn(),
    onDeleteTransactions: fn(),
    onMarkCleared: fn(),
    onMarkUncleared: fn(),
    onDuplicateTransactions: fn(),
    onFlagTransactions: fn(),
    onCategorizeTransactions: fn(),
    onEditMemo: fn(),
    onMoveToAccount: fn(),
    onCancelAdd: fn()
  }
}

export default meta

type Story = StoryObj<typeof TransactionRegister>

export const Empty: Story = {
  args: {
    transactions: []
  }
}

export const WithTransactions: Story = {
  args: {
    transactions: mockTransactions
  }
}

export const WithAddingTransaction: Story = {
  args: {
    transactions: mockTransactions,
    isAddingTransaction: true
  }
}

export const FilteredResults: Story = {
  args: {
    transactions: mockTransactions.slice(0, 1)
  }
}

export const FilterNoResults: Story = {
  args: {
    transactions: []
  }
}
