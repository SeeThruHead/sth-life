import { describe, it, expect, vi } from "vitest"
import { render, screen, fireEvent } from "@testing-library/react"
import { MantineProvider } from "@mantine/core"
import { TransactionContextMenu } from "./TransactionContextMenu"
import type { TransactionView } from "../../types"

const wrap = (ui: React.ReactElement) => render(<MantineProvider>{ui}</MantineProvider>)

const unclearedTx: TransactionView = {
  id: "tx-1",
  accountId: "acc-1",
  date: "2024-01-15",
  amount: -50,
  memo: "Test memo",
  payeeId: "p-1",
  payeeName: "Test Payee",
  category: "cat-1",
  subCategory: null,
  status: "uncleared",
  flag: "none",
  transferTransactionId: null,
  transferAccountId: null,
  approved: true
}

const clearedTx: TransactionView = {
  ...unclearedTx,
  id: "tx-2",
  status: "cleared"
}

const reconciledTx: TransactionView = {
  ...unclearedTx,
  id: "tx-3",
  status: "reconciled"
}

const baseProps = {
  x: 100,
  y: 200,
  selectedIds: ["tx-1"],
  transactions: [unclearedTx, clearedTx, reconciledTx],
  accounts: [
    { id: "acc-1", name: "Checking" },
    { id: "acc-2", name: "Savings" }
  ],
  categoryOptions: [
    {
      group: "Monthly Bills",
      items: [{ value: "cat-1", label: "Groceries" }]
    }
  ],
  onClose: vi.fn(),
  onMarkCleared: vi.fn(),
  onMarkUncleared: vi.fn(),
  onDelete: vi.fn(),
  onDuplicate: vi.fn(),
  onFlag: vi.fn(),
  onCategorize: vi.fn(),
  onEditMemo: vi.fn(),
  onMoveToAccount: vi.fn()
}

describe("TransactionContextMenu", () => {
  it("renders the context menu and backdrop", () => {
    wrap(<TransactionContextMenu {...baseProps} />)
    expect(screen.getByTestId("context-menu")).toBeInTheDocument()
    expect(screen.getByTestId("context-menu-backdrop")).toBeInTheDocument()
  })

  it("calls onClose when backdrop is clicked", () => {
    const onClose = vi.fn()
    wrap(<TransactionContextMenu {...baseProps} onClose={onClose} />)
    fireEvent.click(screen.getByTestId("context-menu-backdrop"))
    expect(onClose).toHaveBeenCalledOnce()
  })

  it("always renders all menu items regardless of callbacks", () => {
    wrap(<TransactionContextMenu {...baseProps} />)
    expect(screen.getByText("Mark as Cleared")).toBeInTheDocument()
    expect(screen.getByText("Mark as Uncleared")).toBeInTheDocument()
    expect(screen.getByText("Duplicate")).toBeInTheDocument()
    expect(screen.getByText("Flag")).toBeInTheDocument()
    expect(screen.getByText("Categorize")).toBeInTheDocument()
    expect(screen.getByText("Edit Memo")).toBeInTheDocument()
    expect(screen.getByText("Move to Account")).toBeInTheDocument()
    expect(screen.getByText("Delete")).toBeInTheDocument()
  })

  it("renders all items with all callbacks provided", () => {
    wrap(<TransactionContextMenu {...baseProps} />)
    expect(screen.getByText("Mark as Cleared")).toBeInTheDocument()
    expect(screen.getByText("Mark as Uncleared")).toBeInTheDocument()
    expect(screen.getByText("Duplicate")).toBeInTheDocument()
    expect(screen.getByText("Flag")).toBeInTheDocument()
    expect(screen.getByText("Categorize")).toBeInTheDocument()
    expect(screen.getByText("Edit Memo")).toBeInTheDocument()
    expect(screen.getByText("Move to Account")).toBeInTheDocument()
    expect(screen.getByText("Delete")).toBeInTheDocument()
  })

  it("does not render count label", () => {
    wrap(<TransactionContextMenu {...baseProps} selectedIds={["tx-1", "tx-2"]} />)
    expect(screen.queryByText("2 transactions")).not.toBeInTheDocument()
  })

  describe("disabled states based on transaction status", () => {
    it("disables Mark as Uncleared when all selected are uncleared", () => {
      wrap(<TransactionContextMenu {...baseProps} selectedIds={["tx-1"]} />)
      const unclearedItem = screen.getByText("Mark as Uncleared").closest("[role='menuitem']")!
      expect(unclearedItem).toHaveAttribute("aria-disabled", "true")

      const clearedItem = screen.getByText("Mark as Cleared").closest("[role='menuitem']")!
      expect(clearedItem).not.toHaveAttribute("aria-disabled")
    })

    it("disables Mark as Cleared when all selected are cleared", () => {
      wrap(<TransactionContextMenu {...baseProps} selectedIds={["tx-2"]} />)
      const clearedItem = screen.getByText("Mark as Cleared").closest("[role='menuitem']")!
      expect(clearedItem).toHaveAttribute("aria-disabled", "true")

      const unclearedItem = screen.getByText("Mark as Uncleared").closest("[role='menuitem']")!
      expect(unclearedItem).not.toHaveAttribute("aria-disabled")
    })

    it("disables Mark as Cleared when all selected are reconciled", () => {
      wrap(<TransactionContextMenu {...baseProps} selectedIds={["tx-3"]} />)
      const clearedItem = screen.getByText("Mark as Cleared").closest("[role='menuitem']")!
      expect(clearedItem).toHaveAttribute("aria-disabled", "true")
    })

    it("enables both when mixed statuses are selected", () => {
      wrap(<TransactionContextMenu {...baseProps} selectedIds={["tx-1", "tx-2"]} />)
      const clearedItem = screen.getByText("Mark as Cleared").closest("[role='menuitem']")!
      const unclearedItem = screen.getByText("Mark as Uncleared").closest("[role='menuitem']")!
      expect(clearedItem).not.toHaveAttribute("aria-disabled")
      expect(unclearedItem).not.toHaveAttribute("aria-disabled")
    })
  })

  describe("enabled states for action items", () => {
    it("does not disable Duplicate or Delete when callbacks are provided", () => {
      wrap(<TransactionContextMenu {...baseProps} />)
      const duplicateItem = screen.getByText("Duplicate").closest("[role='menuitem']")!
      expect(duplicateItem).not.toHaveAttribute("aria-disabled")

      const deleteItem = screen.getByText("Delete").closest("[role='menuitem']")!
      expect(deleteItem).not.toHaveAttribute("aria-disabled")
    })
  })

  describe("click handlers", () => {
    it("calls onDelete with selected IDs and closes menu", () => {
      const onDelete = vi.fn()
      const onClose = vi.fn()
      wrap(<TransactionContextMenu {...baseProps} onClose={onClose} onDelete={onDelete} />)
      fireEvent.click(screen.getByText("Delete"))
      expect(onDelete).toHaveBeenCalledWith(["tx-1"])
      expect(onClose).toHaveBeenCalled()
    })

    it("calls onMarkCleared with selected IDs when clicked", () => {
      const onMarkCleared = vi.fn()
      const onClose = vi.fn()
      wrap(<TransactionContextMenu {...baseProps} onClose={onClose} onMarkCleared={onMarkCleared} />)
      fireEvent.click(screen.getByText("Mark as Cleared"))
      expect(onMarkCleared).toHaveBeenCalledWith(["tx-1"])
      expect(onClose).toHaveBeenCalled()
    })

    it("calls onDuplicate with selected IDs when clicked", () => {
      const onDuplicate = vi.fn()
      const onClose = vi.fn()
      wrap(<TransactionContextMenu {...baseProps} onClose={onClose} onDuplicate={onDuplicate} />)
      fireEvent.click(screen.getByText("Duplicate"))
      expect(onDuplicate).toHaveBeenCalledWith(["tx-1"])
      expect(onClose).toHaveBeenCalled()
    })

    it("does not call onMarkCleared when Mark as Cleared is disabled (all cleared)", () => {
      const onMarkCleared = vi.fn()
      wrap(<TransactionContextMenu {...baseProps} selectedIds={["tx-2"]} onMarkCleared={onMarkCleared} />)
      fireEvent.click(screen.getByText("Mark as Cleared"))
      expect(onMarkCleared).not.toHaveBeenCalled()
    })
  })
})
