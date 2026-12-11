import type { Meta, StoryObj } from "@storybook/react-vite"
import { EditableTransactionRow } from "./EditableTransactionRow"
import { TRANSACTION_GRID_COLUMNS } from "./TransactionTableLayout"

const meta: Meta<typeof EditableTransactionRow> = {
  title: "Transactions/EditableTransactionRow",
  component: EditableTransactionRow,
  tags: ["autodocs"]
}

export default meta

type Story = StoryObj<typeof EditableTransactionRow>

const categoryOptions = [
  {
    group: "🏠 Monthly Bills",
    items: [
      { value: "rent", label: "🏠 Rent/Mortgage" },
      { value: "utilities", label: "🔧 Utilities" },
      { value: "internet", label: "🌐 Internet" }
    ]
  },
  {
    group: "🛍️ Everyday Expenses",
    items: [
      { value: "groceries", label: "🛒 Groceries" },
      { value: "dining", label: "🍽️ Dining Out" },
      { value: "transport", label: "🚗 Transportation" }
    ]
  }
]

const payeeNames = ["Grocery Store", "Coffee Shop", "Gas Station", "Amazon", "Netflix"]

const gridColumns = TRANSACTION_GRID_COLUMNS

const noop = () => {}

export const AllStates: Story = {
  render: () => (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div>
        <div style={{ fontWeight: "bold", marginBottom: 4 }}>New Transaction</div>
        <EditableTransactionRow
          date="2024-01-15"
          payee=""
          category={null}
          memo=""
          outflow={0}
          inflow={0}
          categoryOptions={categoryOptions}
          payeeNames={payeeNames}
          gridColumns={gridColumns}
          onSave={noop}
          onCancel={noop}
        />
      </div>

      <div>
        <div style={{ fontWeight: "bold", marginBottom: 4 }}>Editing Outflow</div>
        <EditableTransactionRow
          date="2024-01-15"
          payee="Grocery Store"
          category="groceries"
          memo="Weekly groceries"
          outflow={85.42}
          inflow={0}
          categoryOptions={categoryOptions}
          payeeNames={payeeNames}
          gridColumns={gridColumns}
          onSave={noop}
          onCancel={noop}
        />
      </div>

      <div>
        <div style={{ fontWeight: "bold", marginBottom: 4 }}>Editing Inflow</div>
        <EditableTransactionRow
          date="2024-01-14"
          payee="Employer Inc"
          category={null}
          memo="Paycheck"
          outflow={0}
          inflow={3500}
          categoryOptions={categoryOptions}
          payeeNames={payeeNames}
          gridColumns={gridColumns}
          onSave={noop}
          onCancel={noop}
        />
      </div>

      <div>
        <div style={{ fontWeight: "bold", marginBottom: 4 }}>With Save And Add</div>
        <EditableTransactionRow
          date="2024-01-15"
          payee=""
          category={null}
          memo=""
          outflow={0}
          inflow={0}
          categoryOptions={categoryOptions}
          payeeNames={payeeNames}
          gridColumns={gridColumns}
          onSave={noop}
          onCancel={noop}
          onSaveAndAdd={noop}
        />
      </div>

      <div>
        <div style={{ fontWeight: "bold", marginBottom: 4 }}>With Transfer Accounts</div>
        <EditableTransactionRow
          date="2024-01-15"
          payee=""
          category={null}
          memo=""
          outflow={0}
          inflow={0}
          categoryOptions={categoryOptions}
          payeeNames={payeeNames}
          transferAccounts={[
            { id: "acc-2", name: "Savings" },
            { id: "acc-3", name: "Credit Card" }
          ]}
          gridColumns={gridColumns}
          onSave={noop}
          onCancel={noop}
        />
      </div>
    </div>
  )
}
