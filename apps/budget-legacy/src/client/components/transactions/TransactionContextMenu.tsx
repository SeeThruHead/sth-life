import { useCallback, useRef, useState } from "react"
import { Box, Text, TextInput } from "@mantine/core"
import {
  IconCheck,
  IconX,
  IconCopy,
  IconFlag,
  IconCategory,
  IconPencil,
  IconArrowRight,
  IconTrash,
  IconChevronRight
} from "@tabler/icons-react"
import type { TransactionView } from "../../types"

export interface TransactionContextMenuProps {
  x: number
  y: number
  selectedIds: string[]
  transactions: TransactionView[]
  accounts: Array<{ id: string; name: string }>
  categoryOptions: Array<{ group: string; items: Array<{ value: string; label: string }> }>
  onClose: () => void
  onMarkCleared: (ids: string[]) => void
  onMarkUncleared: (ids: string[]) => void
  onDelete: (ids: string[]) => void
  onDuplicate: (ids: string[]) => void
  onFlag: (ids: string[], flag: string) => void
  onCategorize: (ids: string[], category: string) => void
  onEditMemo: (ids: string[], memo: string) => void
  onMoveToAccount: (ids: string[], accountId: string) => void
}

const FLAG_COLORS = [
  { value: "red", label: "Red", color: "#ff6b6b" },
  { value: "orange", label: "Orange", color: "#ff922b" },
  { value: "yellow", label: "Yellow", color: "#fcc419" },
  { value: "green", label: "Green", color: "#51cf66" },
  { value: "blue", label: "Blue", color: "#339af0" },
  { value: "purple", label: "Purple", color: "#845ef7" }
]

export const TransactionContextMenu = ({
  x,
  y,
  selectedIds,
  transactions,
  accounts,
  categoryOptions,
  onClose,
  onMarkCleared,
  onMarkUncleared,
  onDelete,
  onDuplicate,
  onFlag,
  onCategorize,
  onEditMemo,
  onMoveToAccount
}: TransactionContextMenuProps) => {
  const [submenu, setSubmenu] = useState<"flag" | "category" | "account" | "memo" | null>(null)
  const [memoValue, setMemoValue] = useState("")
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const openSubmenu = useCallback((which: typeof submenu) => {
    if (closeTimer.current) {
      clearTimeout(closeTimer.current)
      closeTimer.current = null
    }

    setSubmenu(which)
  }, [])

  const scheduleClose = useCallback((which: typeof submenu) => {
    closeTimer.current = setTimeout(() => {
      setSubmenu((prev) => (prev === which ? null : prev))
    }, 150)
  }, [])

  const selectedTxs = selectedIds
    .map((id) => transactions.find((t) => t.id === id))
    .filter(Boolean) as TransactionView[]

  const allClearedOrReconciled =
    selectedTxs.length > 0 && selectedTxs.every((t) => t.status === "cleared" || t.status === "reconciled")

  const allUncleared = selectedTxs.length > 0 && selectedTxs.every((t) => t.status === "uncleared")

  const markClearedDisabled = allClearedOrReconciled
  const markUnclearedDisabled = allUncleared

  const currentAccountId = selectedTxs[0]?.accountId
  const moveTargets = accounts.filter((a) => a.id !== currentAccountId)

  return (
    <>
      <Box
        data-testid="context-menu-backdrop"
        style={{ position: "fixed", inset: 0, zIndex: 999 }}
        onClick={onClose}
        onContextMenu={(e) => {
          e.preventDefault()
          onClose()
        }}
      />

      <Box
        data-testid="context-menu"
        style={{
          position: "fixed",
          left: x,
          top: y,
          zIndex: 1000,
          backgroundColor: "var(--budget-header-bg)",
          border: "1px solid var(--budget-surface-border-strong)",
          borderRadius: 6,
          boxShadow: "0 4px 12px var(--budget-shadow)",
          padding: 4,
          minWidth: 220
        }}
      >
        {/* Section 1: Mark as Cleared / Uncleared */}
        <MenuItem
          icon={<IconCheck size={14} />}
          label="Mark as Cleared"
          disabled={markClearedDisabled}
          onClick={() => {
            onMarkCleared(selectedIds)
            onClose()
          }}
        />
        <MenuItem
          icon={<IconX size={14} />}
          label="Mark as Uncleared"
          disabled={markUnclearedDisabled}
          onClick={() => {
            onMarkUncleared(selectedIds)
            onClose()
          }}
        />

        <MenuDivider />

        {/* Section 2: Duplicate */}
        <MenuItem
          icon={<IconCopy size={14} />}
          label="Duplicate"
          onClick={() => {
            onDuplicate(selectedIds)
            onClose()
          }}
        />

        <MenuDivider />

        {/* Section 3: Flag, Categorize, Edit Memo */}
        <MenuItemWithSubmenu
          icon={<IconFlag size={14} />}
          label="Flag"
          open={submenu === "flag"}
          onOpen={() => openSubmenu("flag")}
          onClose={() => scheduleClose("flag")}
        >
          {FLAG_COLORS.map((f) => (
            <MenuItem
              key={f.value}
              icon={<Box w={12} h={12} bg={f.color} style={{ borderRadius: 2 }} />}
              label={f.label}
              onClick={() => {
                onFlag(selectedIds, f.value)
                onClose()
              }}
            />
          ))}
          <MenuDivider />
          <MenuItem
            icon={<IconX size={14} />}
            label="Clear Flag"
            onClick={() => {
              onFlag(selectedIds, "none")
              onClose()
            }}
          />
        </MenuItemWithSubmenu>

        <MenuItemWithSubmenu
          icon={<IconCategory size={14} />}
          label="Categorize"
          open={submenu === "category"}
          onOpen={() => openSubmenu("category")}
          onClose={() => scheduleClose("category")}
        >
          <MenuItem
            label="Inflow: Ready to Assign"
            onClick={() => {
              onCategorize(selectedIds, "ready-to-assign")
              onClose()
            }}
          />
          <MenuDivider />
          {categoryOptions.map((group) => (
            <Box key={group.group}>
              <Box px="sm" py={2}>
                <Text size="xs" fw={600} c="dimmed">
                  {group.group}
                </Text>
              </Box>
              {group.items.map((item) => (
                <MenuItem
                  key={item.value}
                  label={item.label}
                  onClick={() => {
                    onCategorize(selectedIds, item.value)
                    onClose()
                  }}
                />
              ))}
            </Box>
          ))}
        </MenuItemWithSubmenu>

        <MenuItemWithSubmenu
          icon={<IconPencil size={14} />}
          label="Edit Memo"
          open={submenu === "memo"}
          onOpen={() => openSubmenu("memo")}
          onClose={() => scheduleClose("memo")}
        >
          <Box px="sm" py={4}>
            <TextInput
              size="xs"
              placeholder="Enter memo..."
              value={memoValue}
              onChange={(e) => setMemoValue(e.currentTarget.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && memoValue.trim()) {
                  onEditMemo(selectedIds, memoValue.trim())
                  onClose()
                }

                e.stopPropagation()
              }}
              autoFocus
            />
          </Box>
        </MenuItemWithSubmenu>

        <MenuDivider />

        {/* Section 4: Move to Account */}
        <MenuItemWithSubmenu
          icon={<IconArrowRight size={14} />}
          label="Move to Account"
          open={submenu === "account"}
          onOpen={() => openSubmenu("account")}
          onClose={() => scheduleClose("account")}
        >
          {moveTargets.map((a) => (
            <MenuItem
              key={a.id}
              label={a.name}
              onClick={() => {
                onMoveToAccount(selectedIds, a.id)
                onClose()
              }}
            />
          ))}
        </MenuItemWithSubmenu>

        <MenuDivider />

        {/* Section 5: Delete */}
        <MenuItem
          icon={<IconTrash size={14} />}
          label="Delete"
          color="red"
          onClick={() => {
            onDelete(selectedIds)
            onClose()
          }}
        />
      </Box>
    </>
  )
}

const MenuDivider = () => <Box my={2} style={{ borderTop: "1px solid var(--budget-surface-border)" }} />

const MenuItem = ({
  icon,
  label,
  color,
  disabled,
  onClick
}: {
  icon?: React.ReactNode
  label: string
  color?: string
  disabled?: boolean
  onClick: () => void
}) => (
  <Box
    role="menuitem"
    aria-disabled={disabled || undefined}
    px="sm"
    py={6}
    style={{
      display: "flex",
      alignItems: "center",
      gap: 8,
      borderRadius: 4,
      cursor: disabled ? "default" : "pointer",
      opacity: disabled ? 0.4 : 1,
      color: color && !disabled ? `var(--mantine-color-${color}-6)` : undefined
    }}
    onClick={disabled ? undefined : onClick}
    onMouseEnter={(e) => {
      if (!disabled) e.currentTarget.style.backgroundColor = "var(--budget-surface-hover)"
    }}
    onMouseLeave={(e) => {
      e.currentTarget.style.backgroundColor = "transparent"
    }}
  >
    {icon}
    <Text size="sm">{label}</Text>
  </Box>
)

const MenuItemWithSubmenu = ({
  icon,
  label,
  disabled,
  open,
  onOpen,
  onClose,
  children
}: {
  icon: React.ReactNode
  label: string
  disabled?: boolean
  open: boolean
  onOpen: () => void
  onClose: () => void
  children: React.ReactNode
}) => {
  return (
    <Box
      style={{ position: "relative" }}
      onMouseEnter={disabled ? undefined : onOpen}
      onMouseLeave={disabled ? undefined : onClose}
    >
      <Box
        role="menuitem"
        aria-disabled={disabled || undefined}
        px="sm"
        py={6}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          borderRadius: 4,
          cursor: disabled ? "default" : "pointer",
          opacity: disabled ? 0.4 : 1,
          backgroundColor: open && !disabled ? "var(--budget-surface-hover)" : undefined
        }}
      >
        {icon}
        <Text size="sm" style={{ flex: 1 }}>
          {label}
        </Text>
        <IconChevronRight size={12} style={{ opacity: 0.5 }} />
      </Box>

      {open && !disabled && (
        <Box
          style={{
            position: "absolute",
            left: "100%",
            top: 0,
            marginLeft: 2,
            backgroundColor: "var(--budget-header-bg)",
            border: "1px solid var(--budget-surface-border-strong)",
            borderRadius: 6,
            boxShadow: "0 4px 12px var(--budget-shadow)",
            padding: 4,
            minWidth: 200,
            maxHeight: 320,
            overflowY: "auto",
            zIndex: 1001
          }}
        >
          {children}
        </Box>
      )}
    </Box>
  )
}
