import { useState, useCallback, useEffect, useRef, useMemo } from "react"
import { Box, Text, Checkbox } from "@mantine/core"
import { IconFlag, IconAlertTriangle } from "@tabler/icons-react"
import { NeedsCategoryPill } from "./NeedsCategoryPill"
import type { TransactionView } from "../../types"
import type { AccountView } from "../../types"
import { formatDollarsAbs } from "../../lib/format"
import { ClearedIcon } from "./ClearedIcon"
import { EditableTransactionRow, type TransactionSaveData } from "./EditableTransactionRow"
import { TransactionContextMenu } from "./TransactionContextMenu"
import { useRowSelection } from "./useRowSelection"
import { TRANSACTION_GRID_COLUMNS, TRANSACTION_GRID_COLUMNS_WITH_INFO } from "./TransactionTableLayout"
import dayjs from "dayjs"

export interface TransactionRegisterProps {
  transactions: TransactionView[]
  account: AccountView
  accounts: Array<{ id: string; name: string }>
  categoryOptions: Array<{ group: string; items: Array<{ value: string; label: string }> }>
  payeeNames?: string[]
  transferAccounts?: Array<{ id: string; name: string }>
  isAddingTransaction?: boolean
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
  onCancelAdd?: () => void
  onSaveAndAdd?: (data: TransactionSaveData) => void
}

export const TransactionRegister = ({
  transactions,
  account,
  accounts,
  categoryOptions,
  payeeNames = [],
  transferAccounts = [],
  isAddingTransaction = false,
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
  onCancelAdd,
  onSaveAndAdd
}: TransactionRegisterProps) => {
  const categoryMap = useMemo(() => {
    const map = new Map<string, string>()

    for (const group of categoryOptions) {
      for (const item of group.items) {
        map.set(item.value, item.label)
      }
    }

    return map
  }, [categoryOptions])

  const hasWarnings = useMemo(() => transactions.some((tx) => !tx.category && !tx.transferAccountId), [transactions])

  const gridColumns = hasWarnings ? TRANSACTION_GRID_COLUMNS_WITH_INFO : TRANSACTION_GRID_COLUMNS

  const [editingId, setEditingId] = useState<string | null>(null)
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  const rowIds = useMemo(() => transactions.map((t) => t.id), [transactions])

  const {
    selected,
    handleRowClick,
    handleCheckboxToggle,
    handleSelectAll,
    handleRowContextMenu,
    clearSelection,
    setSelected
  } = useRowSelection({
    rowIds,
    onEditRow: (id) => setEditingId(id)
  })

  const handleContextMenu = useCallback(
    (e: React.MouseEvent, id: string) => {
      e.preventDefault()
      const sel = handleRowContextMenu(id)
      setContextMenu({ x: e.clientX, y: e.clientY })
    },
    [handleRowContextMenu]
  )

  const closeContextMenu = useCallback(() => {
    setContextMenu(null)
  }, [])

  const handleSaveEdit = useCallback(
    (data: TransactionSaveData) => {
      if (editingId && onUpdateTransaction) {
        onUpdateTransaction(editingId, data)
      }

      setEditingId(null)
    },
    [editingId, onUpdateTransaction]
  )

  const handleCancelEdit = useCallback(() => {
    setEditingId(null)
  }, [])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        clearSelection()
        setEditingId(null)
      }
    }

    window.addEventListener("keydown", handleKeyDown)

    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [clearSelection])

  return (
    <Box ref={containerRef} style={{ flex: 1, overflow: "auto" }}>
      {/* Header row */}
      <Box
        style={{
          display: "grid",
          gridTemplateColumns: gridColumns,
          alignItems: "center",
          position: "sticky",
          top: 0,
          zIndex: 5,
          backgroundColor: "var(--budget-surface-hover)",
          borderBottom: "2px solid var(--budget-surface-border-strong)",
          padding: "6px 0",
          fontSize: "0.75rem",
          fontWeight: 600,
          color: "var(--budget-surface-muted-text)"
        }}
      >
        <Box pl={8}>
          <Checkbox
            size="xs"
            checked={selected.size > 0 && selected.size === rowIds.length}
            indeterminate={selected.size > 0 && selected.size < rowIds.length}
            onChange={handleSelectAll}
          />
        </Box>
        {hasWarnings && <Box />}
        <Box />
        <Box px={4}>
          <Text size="xs" fw={600} c="dimmed">
            DATE
          </Text>
        </Box>
        <Box px={4}>
          <Text size="xs" fw={600} c="dimmed">
            PAYEE
          </Text>
        </Box>
        <Box px={4}>
          <Text size="xs" fw={600} c="dimmed">
            CATEGORY
          </Text>
        </Box>
        <Box px={4}>
          <Text size="xs" fw={600} c="dimmed">
            MEMO
          </Text>
        </Box>
        <Box px={4} ta="right">
          <Text size="xs" fw={600} c="dimmed">
            OUTFLOW
          </Text>
        </Box>
        <Box px={4} ta="right">
          <Text size="xs" fw={600} c="dimmed">
            INFLOW
          </Text>
        </Box>
        <Box />
      </Box>

      {/* Add transaction row */}
      {isAddingTransaction && onSaveTransaction && onCancelAdd && (
        <EditableTransactionRow
          date={dayjs().format("YYYY-MM-DD")}
          payee=""
          category={null}
          memo=""
          outflow={0}
          inflow={0}
          categoryOptions={categoryOptions}
          payeeNames={payeeNames}
          transferAccounts={transferAccounts}
          gridColumns={gridColumns}
          hasWarnings={hasWarnings}
          onSave={onSaveTransaction}
          onCancel={onCancelAdd}
          onSaveAndAdd={onSaveAndAdd}
        />
      )}

      {/* Transaction rows */}
      {transactions.map((tx) => {
        if (editingId === tx.id) {
          const outflow = tx.amount < 0 ? Math.abs(tx.amount) : 0
          const inflow = tx.amount >= 0 ? tx.amount : 0

          return (
            <EditableTransactionRow
              key={tx.id}
              date={tx.date}
              payee={tx.payeeName ?? ""}
              category={tx.subCategory ?? tx.category}
              memo={tx.memo ?? ""}
              outflow={outflow}
              inflow={inflow}
              categoryOptions={categoryOptions}
              payeeNames={payeeNames}
              transferAccounts={transferAccounts}
              gridColumns={gridColumns}
              hasWarnings={hasWarnings}
              onSave={handleSaveEdit}
              onCancel={handleCancelEdit}
              checkbox={
                <Checkbox size="xs" checked={selected.has(tx.id)} onChange={() => handleCheckboxToggle(tx.id)} />
              }
            />
          )
        }

        const isSelected = selected.has(tx.id)
        const isTransfer = !!tx.transferAccountId

        return (
          <Box
            key={tx.id}
            onClick={(e) => handleRowClick(tx.id, e)}
            onContextMenu={(e) => handleContextMenu(e, tx.id)}
            style={{
              display: "grid",
              gridTemplateColumns: gridColumns,
              alignItems: "center",
              borderBottom: "1px solid var(--budget-surface-border)",
              padding: "4px 0",
              cursor: "pointer",
              backgroundColor: isSelected ? "var(--budget-selected-row-bg)" : undefined,
              userSelect: "none"
            }}
          >
            <Box pl={8} onClick={(e) => e.stopPropagation()}>
              <Checkbox size="xs" checked={isSelected} onChange={() => handleCheckboxToggle(tx.id)} />
            </Box>
            {hasWarnings && (
              <Box display="flex" style={{ justifyContent: "center" }}>
                {!isTransfer && !tx.category && (
                  <IconAlertTriangle size={14} color="var(--budget-warning-color)" data-testid="alert-icon" />
                )}
              </Box>
            )}
            <Box display="flex" style={{ justifyContent: "center" }}>
              {tx.flag !== "none" && <IconFlag size={14} color={tx.flag} fill={tx.flag} />}
            </Box>
            <Box px={4}>
              <Text size="sm">{dayjs(tx.date).format("MM/DD/YYYY")}</Text>
            </Box>
            <Box px={4}>
              <Text size="sm" lineClamp={1}>
                {tx.payeeName ?? "—"}
              </Text>
            </Box>
            <Box px={4}>
              {isTransfer ? (
                <Text size="sm" c="dimmed" lineClamp={1}>
                  Transfer
                </Text>
              ) : !tx.category ? (
                <NeedsCategoryPill />
              ) : (
                <Text size="sm" c="dimmed" lineClamp={1}>
                  {categoryMap.get(tx.subCategory ?? tx.category ?? "") ?? "Unknown Category"}
                </Text>
              )}
            </Box>
            <Box px={4}>
              <Text size="xs" c="dimmed" lineClamp={1}>
                {tx.memo ?? ""}
              </Text>
            </Box>
            <Box px={4} ta="right">
              {tx.amount < 0 && (
                <Text size="sm" fw={500} c="expense.7">
                  {formatDollarsAbs(tx.amount)}
                </Text>
              )}
            </Box>
            <Box px={4} ta="right">
              {tx.amount >= 0 && (
                <Text size="sm" fw={500} c="income.7">
                  {formatDollarsAbs(tx.amount)}
                </Text>
              )}
            </Box>
            <Box display="flex" style={{ justifyContent: "center" }}>
              <ClearedIcon
                status={tx.status}
                onClick={
                  onMarkCleared && onMarkUncleared
                    ? () =>
                        tx.status === "cleared" || tx.status === "reconciled"
                          ? onMarkUncleared([tx.id])
                          : onMarkCleared([tx.id])
                    : onMarkCleared
                      ? () => onMarkCleared([tx.id])
                      : undefined
                }
              />
            </Box>
          </Box>
        )
      })}

      {transactions.length === 0 && !isAddingTransaction && (
        <Box py="xl" ta="center">
          <Text c="dimmed" size="sm">
            No transactions yet.
          </Text>
        </Box>
      )}

      {/* Context menu */}
      {contextMenu && (
        <TransactionContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          selectedIds={Array.from(selected)}
          transactions={transactions}
          accounts={accounts}
          categoryOptions={categoryOptions}
          onClose={closeContextMenu}
          onMarkCleared={onMarkCleared ?? (() => {})}
          onMarkUncleared={onMarkUncleared ?? (() => {})}
          onDelete={onDeleteTransactions ?? (() => {})}
          onDuplicate={onDuplicateTransactions ?? (() => {})}
          onFlag={onFlagTransactions ?? (() => {})}
          onCategorize={onCategorizeTransactions ?? (() => {})}
          onEditMemo={onEditMemo ?? (() => {})}
          onMoveToAccount={onMoveToAccount ?? (() => {})}
        />
      )}
    </Box>
  )
}
