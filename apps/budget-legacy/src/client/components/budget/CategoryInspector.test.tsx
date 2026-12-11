import { describe, it, expect, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MantineProvider } from "@mantine/core"
import { CategoryInspector, type CategoryInspectorProps } from "./CategoryInspector"
import type { CategoryView, CategoryRowView } from "../../types"

const mockCategory: CategoryView = {
  name: "Groceries",
  group: "Food & Dining",
  sortOrder: 0,
  hidden: false,
  subCategories: [],
  target: null
}

const mockCatRow: CategoryRowView = {
  category: "Groceries",
  budgeted: 500,
  activity: -200,
  balance: 300
}

const defaultProps: CategoryInspectorProps = {
  categories: [mockCategory],
  catRows: [mockCatRow],
  prevCatRows: [],
  allocations: [],
  month: "2026-02",
  onClose: vi.fn(),
  onSaveTarget: vi.fn().mockResolvedValue(undefined),
  onDeleteTarget: vi.fn().mockResolvedValue(undefined),
  onAssignCategory: vi.fn().mockResolvedValue(undefined)
}

const wrap = (ui: React.ReactElement) => render(<MantineProvider>{ui}</MantineProvider>)

describe("CategoryInspector", () => {
  describe("single category header", () => {
    it("displays category name", () => {
      wrap(<CategoryInspector {...defaultProps} />)
      expect(screen.getByText("Groceries")).toBeInTheDocument()
    })

    it("displays group name", () => {
      wrap(<CategoryInspector {...defaultProps} />)
      expect(screen.getByText("Food & Dining")).toBeInTheDocument()
    })
  })

  describe("multi-category header", () => {
    it("displays count of selected categories", () => {
      const secondCat: CategoryView = {
        name: "Restaurants",
        sortOrder: 1,
        hidden: false,
        subCategories: [],
        target: null,
        group: "Food & Dining"
      }

      const secondRow: CategoryRowView = {
        category: "Restaurants",
        budgeted: 100,
        activity: -50,
        balance: 50
      }

      wrap(
        <CategoryInspector {...defaultProps} categories={[mockCategory, secondCat]} catRows={[mockCatRow, secondRow]} />
      )
      expect(screen.getByText("2 Categories Selected")).toBeInTheDocument()
    })

    it("lists category names in subtitle", () => {
      const secondCat: CategoryView = {
        name: "Restaurants",
        sortOrder: 1,
        hidden: false,
        subCategories: [],
        target: null,
        group: "Food & Dining"
      }

      const secondRow: CategoryRowView = {
        category: "Restaurants",
        budgeted: 100,
        activity: -50,
        balance: 50
      }

      wrap(
        <CategoryInspector {...defaultProps} categories={[mockCategory, secondCat]} catRows={[mockCatRow, secondRow]} />
      )
      expect(screen.getByText("Groceries, Restaurants")).toBeInTheDocument()
    })
  })

  describe("balance summary", () => {
    it("displays assigned amount", () => {
      wrap(<CategoryInspector {...defaultProps} />)
      expect(screen.getByText("Assigned")).toBeInTheDocument()
      expect(screen.getByText("$500.00")).toBeInTheDocument()
    })

    it("displays activity amount", () => {
      wrap(<CategoryInspector {...defaultProps} />)
      expect(screen.getByText("Activity")).toBeInTheDocument()
    })

    it("displays available badge", () => {
      wrap(<CategoryInspector {...defaultProps} />)
      expect(screen.getByText("Available")).toBeInTheDocument()
      expect(screen.getByText("$300.00")).toBeInTheDocument()
    })
  })

  describe("close button", () => {
    it("calls onClose when close button is clicked", async () => {
      const onClose = vi.fn()
      const { container } = wrap(<CategoryInspector {...defaultProps} onClose={onClose} />)
      const closeButton = container.querySelector(".mantine-CloseButton-root") as HTMLElement
      expect(closeButton).toBeTruthy()
      await userEvent.click(closeButton)
      expect(onClose).toHaveBeenCalled()
    })
  })

  describe("target section", () => {
    it("shows 'No target set.' when category has no target", () => {
      wrap(<CategoryInspector {...defaultProps} />)
      expect(screen.getByText("No target set.")).toBeInTheDocument()
    })

    it("shows Create Target button for single category", () => {
      wrap(<CategoryInspector {...defaultProps} />)
      expect(screen.getByText("Create Target")).toBeInTheDocument()
    })

    it("does not show target section for multi-category selection", () => {
      const secondCat: CategoryView = {
        name: "Restaurants",
        sortOrder: 1,
        hidden: false,
        subCategories: [],
        target: null,
        group: "Food & Dining"
      }

      wrap(<CategoryInspector {...defaultProps} categories={[mockCategory, secondCat]} catRows={[mockCatRow]} />)
      expect(screen.queryByText("Create Target")).not.toBeInTheDocument()
    })
  })

  describe("auto-assign section", () => {
    it("renders auto-assign section", () => {
      wrap(<CategoryInspector {...defaultProps} />)
      expect(screen.getByText("Auto-Assign")).toBeInTheDocument()
    })

    it("shows underfunded option", () => {
      wrap(<CategoryInspector {...defaultProps} />)
      expect(screen.getByText("Underfunded")).toBeInTheDocument()
    })
  })

  describe("empty state — monthly summary", () => {
    it("shows monthly summary when no categories selected", () => {
      wrap(
        <CategoryInspector
          {...defaultProps}
          categories={[]}
          catRows={[]}
          monthlyTotalBudgeted={2500}
          monthlyTotalActivity={-1200}
          monthlyTotalAvailable={1300}
        />
      )
      expect(screen.getByText("Monthly Summary")).toBeInTheDocument()
      expect(screen.getByText("Total Budgeted")).toBeInTheDocument()
      expect(screen.getByText("$2,500.00")).toBeInTheDocument()
      expect(screen.getByText("Total Activity")).toBeInTheDocument()
      expect(screen.getByText("-$1,200.00")).toBeInTheDocument()
      expect(screen.getByText("Total Available")).toBeInTheDocument()
      expect(screen.getByText("$1,300.00")).toBeInTheDocument()
    })

    it("does not show category name in empty state", () => {
      wrap(<CategoryInspector {...defaultProps} categories={[]} catRows={[]} />)
      expect(screen.queryByText("Groceries")).not.toBeInTheDocument()
    })

    it("shows auto-assign actions when no categories selected", () => {
      wrap(<CategoryInspector {...defaultProps} categories={[]} catRows={[]} />)
      expect(screen.getByText("Auto-Assign")).toBeInTheDocument()
      expect(screen.getByText("Underfunded")).toBeInTheDocument()
      expect(screen.getByText("Assigned Last Month")).toBeInTheDocument()
      expect(screen.getByText("Spent Last Month")).toBeInTheDocument()
      expect(screen.getByText("Average Assigned")).toBeInTheDocument()
    })

    it("shows reset actions when no categories selected", () => {
      wrap(<CategoryInspector {...defaultProps} categories={[]} catRows={[]} />)
      expect(screen.getByText("Reset Available Amounts")).toBeInTheDocument()
      expect(screen.getByText("Reset Assigned Amounts")).toBeInTheDocument()
    })

    it("fires auto-assign callbacks when clicked", async () => {
      const onAutoAssignUnderfunded = vi.fn()
      const onAutoAssignLastMonth = vi.fn()
      wrap(
        <CategoryInspector
          {...defaultProps}
          categories={[]}
          catRows={[]}
          onAutoAssignUnderfunded={onAutoAssignUnderfunded}
          onAutoAssignLastMonth={onAutoAssignLastMonth}
        />
      )
      await userEvent.click(screen.getByText("Underfunded"))
      expect(onAutoAssignUnderfunded).toHaveBeenCalled()
      await userEvent.click(screen.getByText("Assigned Last Month"))
      expect(onAutoAssignLastMonth).toHaveBeenCalled()
    })

    it("fires reset callbacks when clicked", async () => {
      const onResetAvailable = vi.fn()
      const onResetAssigned = vi.fn()
      wrap(
        <CategoryInspector
          {...defaultProps}
          categories={[]}
          catRows={[]}
          onResetAvailable={onResetAvailable}
          onResetAssigned={onResetAssigned}
        />
      )
      await userEvent.click(screen.getByText("Reset Available Amounts"))
      expect(onResetAvailable).toHaveBeenCalled()
      await userEvent.click(screen.getByText("Reset Assigned Amounts"))
      expect(onResetAssigned).toHaveBeenCalled()
    })
  })
})
