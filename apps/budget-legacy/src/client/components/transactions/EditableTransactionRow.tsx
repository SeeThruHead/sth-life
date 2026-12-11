import { useState, useRef, useEffect } from "react"
import { Box, TextInput, Select, Autocomplete, Button, Group } from "@mantine/core"
import { MoneyInput } from "../shared/MoneyInput"
import { DatePickerInput } from "@mantine/dates"
import dayjs from "dayjs"

export interface TransactionSaveData {
  date: string
  payee: string
  category: string | null
  memo: string
  outflow: number
  inflow: number
  transferAccountId?: string
}

export interface EditableTransactionRowProps {
  date: string
  payee: string
  category: string | null
  memo: string
  outflow: number
  inflow: number
  categoryOptions: Array<{ group: string; items: Array<{ value: string; label: string }> }>
  payeeNames?: string[]
  transferAccounts?: Array<{ id: string; name: string }>
  gridColumns: string
  onSave: (data: TransactionSaveData) => void
  onCancel: () => void
  onSaveAndAdd?: (data: TransactionSaveData) => void
  checkbox?: React.ReactNode
  hasWarnings?: boolean
}

export const EditableTransactionRow = ({
  date: initDate,
  payee: initPayee,
  category: initCatId,
  memo: initMemo,
  outflow: initOutflow,
  inflow: initInflow,
  categoryOptions,
  payeeNames = [],
  transferAccounts = [],
  gridColumns,
  onSave,
  onCancel,
  onSaveAndAdd,
  checkbox,
  hasWarnings
}: EditableTransactionRowProps) => {
  const [date, setDate] = useState<Date | null>(dayjs(initDate).toDate())
  const [payee, setPayee] = useState(initPayee)
  const [category, setCategory] = useState<string | null>(initCatId)
  const [memo, setMemo] = useState(initMemo)
  const [outflow, setOutflow] = useState(initOutflow || 0)
  const [inflow, setInflow] = useState(initInflow || 0)

  const dateRef = useRef<HTMLButtonElement>(null)

  const TRANSFER_PREFIX = "Transfer: "
  const transferAccountMap = new Map(transferAccounts.map((a) => [TRANSFER_PREFIX + a.name, a.id]))
  const allPayeeOptions = [...payeeNames, ...transferAccounts.map((a) => TRANSFER_PREFIX + a.name)]

  useEffect(() => {
    const t = setTimeout(() => dateRef.current?.focus(), 50)

    return () => clearTimeout(t)
  }, [])

  const collectData = (): TransactionSaveData => {
    const transferAccountId = transferAccountMap.get(payee)

    return {
      date: date ? dayjs(date).format("YYYY-MM-DD") : dayjs().format("YYYY-MM-DD"),
      payee,
      category: transferAccountId ? null : category,
      memo,
      outflow,
      inflow,
      transferAccountId
    }
  }

  const handleOutflowChange = (v: number) => {
    setOutflow(v)

    if (v > 0) setInflow(0)
  }

  const handleInflowChange = (v: number) => {
    setInflow(v)

    if (v > 0) setOutflow(0)
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      onSave(collectData())
    }

    if (e.key === "Escape") {
      e.preventDefault()
      onCancel()
    }
  }

  const inputStyles = {
    input: {
      border: "1px solid var(--budget-surface-border-strong)",
      borderRadius: 4,
      padding: "2px 8px",
      fontSize: "0.8125rem",
      height: 28,
      minHeight: 28,
      backgroundColor: "var(--budget-header-bg)"
    }
  }

  const handleMoneyKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") e.stopPropagation()
  }

  return (
    <Box data-editing>
      <Box
        onKeyDown={handleKeyDown}
        style={{
          display: "grid",
          gridTemplateColumns: gridColumns,
          alignItems: "center",
          backgroundColor: "var(--budget-editing-row-bg)",
          borderBottom: "1px solid var(--budget-surface-border)",
          padding: "4px 0"
        }}
      >
        <Box pl={8} onClick={(e) => e.stopPropagation()}>
          {checkbox}
        </Box>
        {hasWarnings && <Box />}
        <Box />
        <Box px={2}>
          <DatePickerInput
            ref={dateRef}
            value={date}
            onChange={setDate}
            size="xs"
            valueFormat="YYYY-MM-DD"
            placeholder="Date"
            styles={inputStyles}
            popoverProps={{ withinPortal: true }}
          />
        </Box>
        <Box px={2}>
          <Autocomplete
            value={payee}
            onChange={setPayee}
            data={allPayeeOptions}
            size="xs"
            placeholder="Payee"
            styles={inputStyles}
            maxDropdownHeight={200}
          />
        </Box>
        <Box px={2}>
          <Select
            value={category}
            onChange={setCategory}
            data={categoryOptions}
            size="xs"
            placeholder="Category"
            styles={inputStyles}
            searchable
            clearable
            maxDropdownHeight={200}
            comboboxProps={{ withinPortal: true }}
          />
        </Box>
        <Box px={2}>
          <TextInput
            value={memo}
            onChange={(e) => setMemo(e.currentTarget.value)}
            size="xs"
            placeholder="Memo"
            styles={inputStyles}
          />
        </Box>
        <Box px={2}>
          <MoneyInput
            value={outflow}
            onChange={handleOutflowChange}
            size="xs"
            aria-label="Outflow"
            styles={{ input: { ...inputStyles.input, textAlign: "right" as const } }}
            onKeyDown={handleMoneyKeyDown}
          />
        </Box>
        <Box px={2}>
          <MoneyInput
            value={inflow}
            onChange={handleInflowChange}
            size="xs"
            aria-label="Inflow"
            styles={{ input: { ...inputStyles.input, textAlign: "right" as const } }}
            onKeyDown={handleMoneyKeyDown}
          />
        </Box>
        <Box />
      </Box>

      <Box
        style={{
          display: "grid",
          gridTemplateColumns: gridColumns,
          alignItems: "center",
          backgroundColor: "var(--budget-editing-row-bg)",
          borderBottom: "2px solid var(--mantine-color-brand-5)",
          padding: "4px 0"
        }}
      >
        <Box />
        {hasWarnings && <Box />}
        <Box />
        <Box />
        <Box />
        <Box />
        <Box />
        <Box />
        <Box px={2} display="flex" style={{ justifyContent: "flex-end", gap: 4 }}>
          <Group gap={4} wrap="nowrap">
            <Button size="compact-xs" variant="subtle" color="gray" onClick={onCancel}>
              Cancel
            </Button>
            <Button size="compact-xs" variant="primary" onClick={() => onSave(collectData())}>
              Save
            </Button>
            {onSaveAndAdd && (
              <Button size="compact-xs" variant="light" onClick={() => onSaveAndAdd(collectData())}>
                Save and add another
              </Button>
            )}
          </Group>
        </Box>
        <Box />
      </Box>
    </Box>
  )
}
