import { useState, useCallback, useMemo } from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { MantineProvider } from "@mantine/core"
import { AppLayout } from "../layout/AppLayout"
import { PureSidebar } from "../sidebar/PureSidebar"
import { PureAccountPage } from "../transactions/PureAccountPage"
import type { TransactionSaveData } from "../transactions/EditableTransactionRow"
import { ThemeSelector } from "../shared/ThemeSelector"
import { sidebarAccounts } from "./_sidebarData"
import { themes, createCssVariablesResolver } from "../../theme/themes"
import type { ThemeName, ColorMode } from "../../theme/themes"
import type { TransactionView, AccountView } from "../../types"

const interactiveAccount: AccountView = {
  id: "acc-1",
  name: "Main Checking",
  type: "checking",
  closed: false,
  sortOrder: 0,
  note: null,
  balance: 4285.63,
  clearedBalance: 3935.63,
  unclearedBalance: 350.0
}

const interactiveAccounts = [
  { id: "acc-1", name: "Main Checking" },
  { id: "acc-2", name: "Savings" },
  { id: "acc-3", name: "Visa" }
]

const interactiveCategoryOptions = [
  {
    group: "🏠 Fixed Bills",
    items: [
      { value: "cat-rent", label: "🏠 Rent" },
      { value: "cat-elec", label: "⚡ Electricity" },
      { value: "cat-inet", label: "🌐 Internet" }
    ]
  },
  {
    group: "🛍️ Flexible Spending",
    items: [
      { value: "cat-groc", label: "🛒 Groceries" },
      { value: "cat-dine", label: "🍽️ Dining Out" },
      { value: "cat-coffee", label: "☕ Coffee" },
      { value: "cat-gas", label: "⛽ Gas" }
    ]
  },
  {
    group: "📅 Annual Bills",
    items: [{ value: "cat-prime", label: "📦 Amazon Prime" }]
  },
  {
    group: "💰 Savings Goals",
    items: [
      { value: "cat-emerg", label: "🏦 Emergency Fund" },
      { value: "cat-retire", label: "🏦 Retirement" }
    ]
  },
  {
    group: "👤 Personal",
    items: [
      { value: "cat-cloth", label: "👕 Clothing" },
      { value: "cat-gifts", label: "🎁 Gifts" },
      { value: "cat-fun", label: "🎉 Fun Money" }
    ]
  },
  {
    group: "💰 Income",
    items: [{ value: "cat-income", label: "💰 Salary" }]
  }
]

const interactivePayees = [
  "Loblaws",
  "Shell Gas",
  "Netflix",
  "Tim Hortons",
  "Transfer: Savings",
  "Walmart",
  "Starbucks",
  "Amazon",
  "Costco",
  "ACME Corp",
  "Hydro One",
  "Bell Canada",
  "Canadian Tire",
  "Uber Eats",
  "Spotify"
]

const interactiveTransferAccounts = [
  { id: "acc-2", name: "Savings" },
  { id: "acc-3", name: "Visa" }
]

let txCounter = 30

const initialTransactions: TransactionView[] = [
  {
    id: "tx-1",
    accountId: "acc-1",
    date: "2026-02-15",
    amount: 3500,
    memo: "Bi-weekly paycheck",
    payeeId: "p-acme",
    payeeName: "ACME Corp",
    category: "cat-income",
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
    date: "2026-02-14",
    amount: -127.43,
    memo: "Valentine's Day dinner",
    payeeId: "p-dine",
    payeeName: "Uber Eats",
    category: "cat-dine",
    subCategory: null,
    status: "cleared",
    flag: "red",
    transferTransactionId: null,
    transferAccountId: null,
    approved: true
  },
  {
    id: "tx-3",
    accountId: "acc-1",
    date: "2026-02-13",
    amount: -85.92,
    memo: "Weekly groceries",
    payeeId: "p-loblaw",
    payeeName: "Loblaws",
    category: "cat-groc",
    subCategory: null,
    status: "cleared",
    flag: "none",
    transferTransactionId: null,
    transferAccountId: null,
    approved: true
  },
  {
    id: "tx-4",
    accountId: "acc-1",
    date: "2026-02-12",
    amount: -45.0,
    memo: null,
    payeeId: "p-shell",
    payeeName: "Shell Gas",
    category: "cat-gas",
    subCategory: null,
    status: "uncleared",
    flag: "none",
    transferTransactionId: null,
    transferAccountId: null,
    approved: true
  },
  {
    id: "tx-5",
    accountId: "acc-1",
    date: "2026-02-11",
    amount: -15.99,
    memo: "Monthly subscription",
    payeeId: "p-netflix",
    payeeName: "Netflix",
    category: "cat-fun",
    subCategory: null,
    status: "cleared",
    flag: "none",
    transferTransactionId: null,
    transferAccountId: null,
    approved: true
  },
  {
    id: "tx-6",
    accountId: "acc-1",
    date: "2026-02-10",
    amount: -6.25,
    memo: "Morning latte",
    payeeId: "p-tim",
    payeeName: "Tim Hortons",
    category: "cat-coffee",
    subCategory: null,
    status: "cleared",
    flag: "none",
    transferTransactionId: null,
    transferAccountId: null,
    approved: true
  },
  {
    id: "tx-7",
    accountId: "acc-1",
    date: "2026-02-09",
    amount: -500,
    memo: "Monthly savings transfer",
    payeeId: null,
    payeeName: "Transfer: Savings",
    category: null,
    subCategory: null,
    status: "cleared",
    flag: "none",
    transferTransactionId: "tx-7b",
    transferAccountId: "acc-2",
    approved: true
  },
  {
    id: "tx-8",
    accountId: "acc-1",
    date: "2026-02-08",
    amount: -1800,
    memo: "February rent",
    payeeId: "p-landlord",
    payeeName: "Landlord Properties",
    category: "cat-rent",
    subCategory: null,
    status: "cleared",
    flag: "none",
    transferTransactionId: null,
    transferAccountId: null,
    approved: true
  },
  {
    id: "tx-9",
    accountId: "acc-1",
    date: "2026-02-07",
    amount: -112.5,
    memo: "Groceries + cleaning supplies",
    payeeId: "p-costco",
    payeeName: "Costco",
    category: "cat-groc",
    subCategory: null,
    status: "cleared",
    flag: "blue",
    transferTransactionId: null,
    transferAccountId: null,
    approved: true
  },
  {
    id: "tx-10",
    accountId: "acc-1",
    date: "2026-02-06",
    amount: -38.99,
    memo: null,
    payeeId: "p-walmart",
    payeeName: "Walmart",
    category: null,
    subCategory: null,
    status: "uncleared",
    flag: "none",
    transferTransactionId: null,
    transferAccountId: null,
    approved: true
  },
  {
    id: "tx-11",
    accountId: "acc-1",
    date: "2026-02-05",
    amount: -75.0,
    memo: "Internet bill",
    payeeId: "p-bell",
    payeeName: "Bell Canada",
    category: "cat-inet",
    subCategory: null,
    status: "cleared",
    flag: "none",
    transferTransactionId: null,
    transferAccountId: null,
    approved: true
  },
  {
    id: "tx-12",
    accountId: "acc-1",
    date: "2026-02-03",
    amount: -5.75,
    memo: "Coffee and donut",
    payeeId: "p-tim",
    payeeName: "Tim Hortons",
    category: "cat-coffee",
    subCategory: null,
    status: "cleared",
    flag: "none",
    transferTransactionId: null,
    transferAccountId: null,
    approved: true
  },
  {
    id: "tx-13",
    accountId: "acc-1",
    date: "2026-02-01",
    amount: 3500,
    memo: "Bi-weekly paycheck",
    payeeId: "p-acme",
    payeeName: "ACME Corp",
    category: "cat-income",
    subCategory: null,
    status: "cleared",
    flag: "none",
    transferTransactionId: null,
    transferAccountId: null,
    approved: true
  },
  {
    id: "tx-14",
    accountId: "acc-1",
    date: "2026-02-01",
    amount: -110.25,
    memo: "January electricity",
    payeeId: "p-hydro",
    payeeName: "Hydro One",
    category: "cat-elec",
    subCategory: null,
    status: "cleared",
    flag: "none",
    transferTransactionId: null,
    transferAccountId: null,
    approved: true
  },
  {
    id: "tx-15",
    accountId: "acc-1",
    date: "2026-01-30",
    amount: -62.4,
    memo: null,
    payeeId: "p-ctire",
    payeeName: "Canadian Tire",
    category: "cat-cloth",
    subCategory: null,
    status: "cleared",
    flag: "none",
    transferTransactionId: null,
    transferAccountId: null,
    approved: true
  },
  {
    id: "tx-16",
    accountId: "acc-1",
    date: "2026-01-28",
    amount: -9.99,
    memo: "Monthly subscription",
    payeeId: "p-spotify",
    payeeName: "Spotify",
    category: "cat-fun",
    subCategory: null,
    status: "cleared",
    flag: "none",
    transferTransactionId: null,
    transferAccountId: null,
    approved: true
  },
  {
    id: "tx-17",
    accountId: "acc-1",
    date: "2026-01-25",
    amount: -95.8,
    memo: "Weekly groceries",
    payeeId: "p-loblaw",
    payeeName: "Loblaws",
    category: "cat-groc",
    subCategory: null,
    status: "cleared",
    flag: "none",
    transferTransactionId: null,
    transferAccountId: null,
    approved: true
  },
  {
    id: "tx-18",
    accountId: "acc-1",
    date: "2026-01-22",
    amount: -42.5,
    memo: "Fill up",
    payeeId: "p-shell",
    payeeName: "Shell Gas",
    category: "cat-gas",
    subCategory: null,
    status: "cleared",
    flag: "none",
    transferTransactionId: null,
    transferAccountId: null,
    approved: true
  },
  {
    id: "tx-19",
    accountId: "acc-1",
    date: "2026-01-20",
    amount: -8.5,
    memo: "Breakfast sandwich + coffee",
    payeeId: "p-starbucks",
    payeeName: "Starbucks",
    category: "cat-coffee",
    subCategory: null,
    status: "cleared",
    flag: "none",
    transferTransactionId: null,
    transferAccountId: null,
    approved: true
  },
  {
    id: "tx-20",
    accountId: "acc-1",
    date: "2026-01-18",
    amount: 3500,
    memo: "Bi-weekly paycheck",
    payeeId: "p-acme",
    payeeName: "ACME Corp",
    category: "cat-income",
    subCategory: null,
    status: "cleared",
    flag: "none",
    transferTransactionId: null,
    transferAccountId: null,
    approved: true
  },
  {
    id: "tx-21",
    accountId: "acc-1",
    date: "2026-01-15",
    amount: -1800,
    memo: "January rent",
    payeeId: "p-landlord",
    payeeName: "Landlord Properties",
    category: "cat-rent",
    subCategory: null,
    status: "cleared",
    flag: "none",
    transferTransactionId: null,
    transferAccountId: null,
    approved: true
  },
  {
    id: "tx-22",
    accountId: "acc-1",
    date: "2026-01-12",
    amount: -139.0,
    memo: "Annual renewal",
    payeeId: "p-amazon",
    payeeName: "Amazon",
    category: "cat-prime",
    subCategory: null,
    status: "cleared",
    flag: "green",
    transferTransactionId: null,
    transferAccountId: null,
    approved: true
  },
  {
    id: "tx-23",
    accountId: "acc-1",
    date: "2026-01-10",
    amount: -88.3,
    memo: "Groceries",
    payeeId: "p-loblaw",
    payeeName: "Loblaws",
    category: "cat-groc",
    subCategory: null,
    status: "cleared",
    flag: "none",
    transferTransactionId: null,
    transferAccountId: null,
    approved: true
  },
  {
    id: "tx-24",
    accountId: "acc-1",
    date: "2026-01-08",
    amount: -500,
    memo: "Monthly savings transfer",
    payeeId: null,
    payeeName: "Transfer: Savings",
    category: null,
    subCategory: null,
    status: "cleared",
    flag: "none",
    transferTransactionId: "tx-24b",
    transferAccountId: "acc-2",
    approved: true
  },
  {
    id: "tx-25",
    accountId: "acc-1",
    date: "2026-01-05",
    amount: -55.0,
    memo: "Birthday gift for Mom",
    payeeId: "p-walmart",
    payeeName: "Walmart",
    category: "cat-gifts",
    subCategory: null,
    status: "cleared",
    flag: "purple",
    transferTransactionId: null,
    transferAccountId: null,
    approved: true
  },
  {
    id: "tx-26",
    accountId: "acc-1",
    date: "2026-01-04",
    amount: 3500,
    memo: "Bi-weekly paycheck",
    payeeId: "p-acme",
    payeeName: "ACME Corp",
    category: "cat-income",
    subCategory: null,
    status: "cleared",
    flag: "none",
    transferTransactionId: null,
    transferAccountId: null,
    approved: true
  },
  {
    id: "tx-27",
    accountId: "acc-1",
    date: "2026-01-03",
    amount: -75.0,
    memo: "Internet bill",
    payeeId: "p-bell",
    payeeName: "Bell Canada",
    category: "cat-inet",
    subCategory: null,
    status: "cleared",
    flag: "none",
    transferTransactionId: null,
    transferAccountId: null,
    approved: true
  },
  {
    id: "tx-28",
    accountId: "acc-1",
    date: "2026-01-02",
    amount: -22.5,
    memo: null,
    payeeId: "p-ubereats",
    payeeName: "Uber Eats",
    category: null,
    subCategory: null,
    status: "cleared",
    flag: "none",
    transferTransactionId: null,
    transferAccountId: null,
    approved: true
  }
]

const meta: Meta = {
  title: "Full Pages/Transactions",
  parameters: { layout: "fullscreen" }
}

export default meta

type Story = StoryObj

const FullTransactionsPageRender = () => {
  const [themeName, setThemeName] = useState<ThemeName>("green")
  const [colorMode, setColorMode] = useState<ColorMode>("light")
  const [transactions, setTransactions] = useState<TransactionView[]>(initialTransactions)
  const [search, setSearch] = useState("")

  const filteredTransactions = useMemo(() => {
    if (!search) return transactions
    const q = search.toLowerCase()

    return transactions.filter((tx) => tx.payeeName?.toLowerCase().includes(q) || tx.memo?.toLowerCase().includes(q))
  }, [transactions, search])

  const onSaveTransaction = useCallback((data: TransactionSaveData) => {
    const id = `tx-new-${++txCounter}`
    const amount = data.inflow > 0 ? data.inflow : -data.outflow

    const newTx: TransactionView = {
      id,
      accountId: "acc-1",
      date: data.date,
      amount,
      memo: data.memo || null,
      payeeId: null,
      payeeName: data.payee || null,
      category: data.category,
      subCategory: null,
      status: "uncleared",
      flag: "none",
      transferTransactionId: data.transferAccountId ? `${id}-transfer` : null,
      transferAccountId: data.transferAccountId ?? null,
      approved: true
    }

    setTransactions((prev) => [newTx, ...prev])
  }, [])

  const onUpdateTransaction = useCallback((id: string, data: TransactionSaveData) => {
    setTransactions((prev) =>
      prev.map((tx) => {
        if (tx.id !== id) return tx
        const amount = data.inflow > 0 ? data.inflow : -data.outflow

        return {
          ...tx,
          date: data.date,
          amount,
          memo: data.memo || null,
          payeeName: data.payee || tx.payeeName,
          category: data.category,
          transferAccountId: data.transferAccountId ?? tx.transferAccountId
        }
      })
    )
  }, [])

  const onDeleteTransactions = useCallback((ids: string[]) => {
    const idSet = new Set(ids)
    setTransactions((prev) => prev.filter((tx) => !idSet.has(tx.id)))
  }, [])

  const onMarkCleared = useCallback((ids: string[]) => {
    const idSet = new Set(ids)
    setTransactions((prev) => prev.map((tx) => (idSet.has(tx.id) ? { ...tx, status: "cleared" as const } : tx)))
  }, [])

  const onMarkUncleared = useCallback((ids: string[]) => {
    const idSet = new Set(ids)
    setTransactions((prev) => prev.map((tx) => (idSet.has(tx.id) ? { ...tx, status: "uncleared" as const } : tx)))
  }, [])

  const onDuplicateTransactions = useCallback((ids: string[]) => {
    const idSet = new Set(ids)
    setTransactions((prev) => {
      const dupes = prev
        .filter((tx) => idSet.has(tx.id))
        .map((tx) => ({
          ...tx,
          id: `tx-dup-${++txCounter}`,
          status: "uncleared" as const
        }))

      return [...dupes, ...prev]
    })
  }, [])

  const onFlagTransactions = useCallback((ids: string[], flag: string) => {
    const idSet = new Set(ids)
    setTransactions((prev) => prev.map((tx) => (idSet.has(tx.id) ? { ...tx, flag } : tx)))
  }, [])

  const onCategorizeTransactions = useCallback((ids: string[], category: string) => {
    const idSet = new Set(ids)
    setTransactions((prev) => prev.map((tx) => (idSet.has(tx.id) ? { ...tx, category } : tx)))
  }, [])

  const onEditMemo = useCallback((ids: string[], memo: string) => {
    const idSet = new Set(ids)
    setTransactions((prev) => prev.map((tx) => (idSet.has(tx.id) ? { ...tx, memo } : tx)))
  }, [])

  const onMoveToAccount = useCallback((ids: string[], _accountId: string) => {
    const idSet = new Set(ids)
    setTransactions((prev) => prev.filter((tx) => !idSet.has(tx.id)))
  }, [])

  return (
    <MantineProvider
      theme={themes[themeName]}
      forceColorScheme={colorMode}
      cssVariablesResolver={createCssVariablesResolver(themeName)}
    >
      <AppLayout
        sidebar={
          <PureSidebar
            budgetName="My Budget"
            accounts={sidebarAccounts}
            activePath="/accounts/acc-1"
            onAddAccountClick={() => console.log("Add account")}
            footer={
              <ThemeSelector
                themeName={themeName}
                colorMode={colorMode}
                onThemeChange={setThemeName}
                onColorModeChange={setColorMode}
              />
            }
          />
        }
      >
        <PureAccountPage
          account={interactiveAccount}
          transactions={filteredTransactions}
          accounts={interactiveAccounts}
          categoryOptions={interactiveCategoryOptions}
          payeeNames={interactivePayees}
          transferAccounts={interactiveTransferAccounts}
          search={search}
          onSearchChange={setSearch}
          onSaveTransaction={onSaveTransaction}
          onUpdateTransaction={onUpdateTransaction}
          onDeleteTransactions={onDeleteTransactions}
          onMarkCleared={onMarkCleared}
          onMarkUncleared={onMarkUncleared}
          onDuplicateTransactions={onDuplicateTransactions}
          onFlagTransactions={onFlagTransactions}
          onCategorizeTransactions={onCategorizeTransactions}
          onEditMemo={onEditMemo}
          onMoveToAccount={onMoveToAccount}
          onReconcile={() => console.log("Reconcile")}
        />
      </AppLayout>
    </MantineProvider>
  )
}

export const Default: Story = {
  render: () => <FullTransactionsPageRender />
}
