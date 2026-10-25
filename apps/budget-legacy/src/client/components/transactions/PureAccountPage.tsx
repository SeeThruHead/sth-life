import { useState } from "react"
import { Box } from "@mantine/core"
import type { TransactionView } from "../../types"
import type { AccountView } from "../../types"
import { AccountHeader } from "./AccountHeader"
import { TransactionToolbar } from "./TransactionToolbar"
import { TransactionRegister } from "./TransactionRegister"
import type { TransactionSaveData } from "./EditableTransactionRow"

export interface PureAccountPageProps {
  account: AccountView
  transactions: TransactionView[]
  accounts: Array<{ id: string; name: string }>
  categoryOptions: Array<{ group: string; items: Array<{ value: string; label: string }> }>
  payeeNames?: string[]
  transferAccounts?: Array<{ id: string; name: string }>
  search?: string
  onSearchChange?: (value: string) => void
  onSaveTransaction?: (data: TransactionSaveData) => void
  onUpdateTransaction?: (id: string, data: TransactionSaveData) => void
  onDeleteTransactions?: (ids: string[]) => void
  onMarkCleared?: (ids: string[]) => void
  onMarkUncleared?: (ids: string[]) => void
  onDuplicateTransactions?: (ids: string[]) => void
  onFlagTransactions?: (ids: string[], flag: string) => void
  onCategorizeTransactions?: (ids: string[], category: string) => void
  onEditMemo?: (ids: string[], memo: string) => void
  onMoveToAccount?: (ids: string[], accountId: string) => void
  onReconcile?: () => void
  canUndo?: boolean
  canRedo?: boolean
  onUndo?: () => void
  onRedo?: () => void
}

export const PureAccountPage = ({
  account,
  transactions,
  accounts,
  categoryOptions,
  payeeNames = [],
  transferAccounts = [],
  search: controlledSearch,
  onSearchChange: controlledOnSearchChange,
  onSaveTransaction,
  onUpdateTransaction,
  onDeleteTransactions,
  onMarkCleared,
  onMarkUncleared,
  onDuplicateTransactions,
  onFlagTransactions,
  onCategorizeTransactions,
  onEditMemo,
  onMoveToAccount,
  onReconcile,
  canUndo,
  canRedo,
  onUndo,
  onRedo
}: PureAccountPageProps) => {
  const [internalSearch, setInternalSearch] = useState("")
  const [isAddingTransaction, setIsAddingTransaction] = useState(false)

  const search = controlledSearch ?? internalSearch
  const onSearchChange = controlledOnSearchChange ?? setInternalSearch

  const handleAddTransaction = () => setIsAddingTransaction(true)
  const handleCancelAdd = () => setIsAddingTransaction(false)

  const handleSaveTransaction = (data: TransactionSaveData) => {
    onSaveTransaction?.(data)
    setIsAddingTransaction(false)
  }

  const handleSaveAndAdd = (data: TransactionSaveData) => {
    onSaveTransaction?.(data)
  }

  return (
    <Box style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <AccountHeader account={account} onReconcile={onReconcile} />
      <TransactionToolbar
        accountName={account.name}
        search={search}
        onSearchChange={onSearchChange}
        onAddTransaction={handleAddTransaction}
        hideAddButton={isAddingTransaction}
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={onUndo}
        onRedo={onRedo}
      />
      <TransactionRegister
        transactions={transactions}
        account={account}
        accounts={accounts}
        categoryOptions={categoryOptions}
        payeeNames={payeeNames}
        transferAccounts={transferAccounts}
        isAddingTransaction={isAddingTransaction}
        onSaveTransaction={handleSaveTransaction}
        onUpdateTransaction={onUpdateTransaction}
        onDeleteTransactions={onDeleteTransactions}
        onMarkCleared={onMarkCleared}
        onMarkUncleared={onMarkUncleared}
        onDuplicateTransactions={onDuplicateTransactions}
        onFlagTransactions={onFlagTransactions}
        onCategorizeTransactions={onCategorizeTransactions}
        onEditMemo={onEditMemo}
        onMoveToAccount={onMoveToAccount}
        onCancelAdd={handleCancelAdd}
        onSaveAndAdd={handleSaveAndAdd}
      />
    </Box>
  )
}
