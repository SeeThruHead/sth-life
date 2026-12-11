import { describe, it, expect, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MantineProvider } from "@mantine/core"
import { TargetEditor, type TargetEditorProps } from "./TargetEditor"
import type { TargetData } from "../../types"

const renderEditor = (overrides: Partial<TargetEditorProps> = {}) => {
  const props: TargetEditorProps = {
    onSave: vi.fn(),
    onCancel: vi.fn(),
    ...overrides
  }

  const user = userEvent.setup()
  render(
    <MantineProvider>
      <TargetEditor {...props} />
    </MantineProvider>
  )

  return { user, props }
}

describe("TargetEditor", () => {
  describe("tab switching", () => {
    it("renders all four tabs", () => {
      renderEditor()
      expect(screen.getByText("Weekly")).toBeInTheDocument()
      expect(screen.getByText("Monthly")).toBeInTheDocument()
      expect(screen.getByText("Yearly")).toBeInTheDocument()
      expect(screen.getByText("Custom")).toBeInTheDocument()
    })
    it("defaults to Monthly tab", () => {
      renderEditor()
      expect(screen.getByText("I need")).toBeInTheDocument()
      expect(screen.getByText("By")).toBeInTheDocument()
    })
  })
  describe("Weekly target", () => {
    it("saves with correct shape", async () => {
      const { user, props } = renderEditor()
      await user.click(screen.getByText("Weekly"))
      await user.click(screen.getByText("Save Target"))
      expect(props.onSave).toHaveBeenCalledWith({
        type: "weekly",
        amount: 0,
        dayOfWeek: 6,
        nextPeriodBehavior: "set_aside"
      })
    })
    it("uses initial values when provided", () => {
      const initial: TargetData = { type: "weekly", amount: 100, dayOfWeek: 1, nextPeriodBehavior: "refill" }
      renderEditor({ initial })
      expect(screen.getByText("Every")).toBeInTheDocument()
    })
  })
  describe("Monthly target", () => {
    it("saves with correct shape", async () => {
      const { user, props } = renderEditor()
      await user.click(screen.getByText("Save Target"))
      expect(props.onSave).toHaveBeenCalledWith({
        type: "monthly",
        amount: 0,
        dayOfMonth: 0,
        nextPeriodBehavior: "set_aside"
      })
    })
  })
  describe("Custom target", () => {
    it("saves with correct shape", async () => {
      const { user, props } = renderEditor()
      await user.click(screen.getByText("Custom"))
      await user.click(screen.getByText("Save Target"))
      expect(props.onSave).toHaveBeenCalledWith({
        type: "custom",
        amount: 0,
        customBehavior: "set_aside"
      })
    })
  })
  describe("actions", () => {
    it("calls onCancel when Cancel is clicked", async () => {
      const { user, props } = renderEditor()
      await user.click(screen.getByText("Cancel"))
      expect(props.onCancel).toHaveBeenCalled()
    })
    it("shows Delete button when onDelete is provided", () => {
      renderEditor({ onDelete: vi.fn() })
      expect(screen.getByText("Delete")).toBeInTheDocument()
    })
    it("does not show Delete button when onDelete is not provided", () => {
      renderEditor()
      expect(screen.queryByText("Delete")).not.toBeInTheDocument()
    })
  })
})
