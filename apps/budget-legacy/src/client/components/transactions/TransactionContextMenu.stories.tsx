import type { Meta, StoryObj } from "@storybook/react-vite"
import { TransactionContextMenu } from "./TransactionContextMenu"
import type { TransactionView } from "../../types"
import { fn } from "storybook/test"

const baseTx: TransactionView = {
  id: "tx-1",
  accountId: "acc-1",
  date: "2026-01-15",
  amount: -5000,
  memo: "Coffee",
  payeeId: "p-1",
  payeeName: "Starbucks",
  category: "cat-1",
  subCategory: null,
  status: "uncleared",
  flag: "none",
  transferTransactionId: null,
  transferAccountId: null,
  approved: true
}

const clearedTx: TransactionView = { ...baseTx, id: "tx-2", status: "cleared" }

const accounts = [
  { id: "acc-1", name: "Checking" },
  { id: "acc-2", name: "Savings" },
  { id: "acc-3", name: "Credit Card" }
]

const categoryOptions = [
  {
    group: "🏠 Bills",
    items: [
      { value: "cat-rent", label: "🏠 Rent" },
      { value: "cat-utils", label: "🔧 Utilities" }
    ]
  },
  {
    group: "🛍️ Lifestyle",
    items: [
      { value: "cat-food", label: "🛒 Groceries" },
      { value: "cat-fun", label: "🎉 Entertainment" }
    ]
  }
]

const allCallbacks = {
  onMarkCleared: fn(),
  onMarkUncleared: fn(),
  onDelete: fn(),
  onDuplicate: fn(),
  onFlag: fn(),
  onCategorize: fn(),
  onEditMemo: fn(),
  onMoveToAccount: fn()
}

const meta: Meta<typeof TransactionContextMenu> = {
  title: "Transactions/TransactionContextMenu",
  component: TransactionContextMenu,
  tags: ["autodocs"],
  args: {
    x: 100,
    y: 100,
    onClose: fn(),
    accounts,
    categoryOptions,
    ...allCallbacks
  }
}

export default meta

type Story = StoryObj<typeof TransactionContextMenu>

const unclearedTx2: TransactionView = { ...baseTx, id: "tx-3" }

const allStatesConfigs = [
  {
    label: "All Uncleared",
    props: {
      selectedIds: ["tx-1", "tx-3"],
      transactions: [baseTx, unclearedTx2],
      accounts,
      categoryOptions,
      ...allCallbacks
    }
  },
  {
    label: "All Cleared",
    props: {
      selectedIds: ["tx-2"],
      transactions: [clearedTx],
      accounts,
      categoryOptions,
      ...allCallbacks
    }
  },
  {
    label: "Mixed",
    props: {
      selectedIds: ["tx-1", "tx-2"],
      transactions: [baseTx, clearedTx],
      accounts,
      categoryOptions,
      ...allCallbacks
    }
  }
]

export const AllStates: Story = {
  render: () => (
    <div style={{ display: "flex", gap: 32, flexWrap: "wrap", padding: 16 }}>
      {allStatesConfigs.map(({ label, props }) => (
        <div key={label} style={{ display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
          <div style={{ fontWeight: 700, marginBottom: 8 }}>{label}</div>
          {/* transform creates a new containing block so position:fixed acts like absolute */}
          <div style={{ transform: "scale(1)", width: 260, minHeight: 400, position: "relative" }}>
            <TransactionContextMenu x={0} y={0} onClose={fn()} {...props} />
          </div>
        </div>
      ))}
    </div>
  )
}
