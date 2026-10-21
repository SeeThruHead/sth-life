import { describe, it, expect, vi } from "vitest"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MantineProvider, Button } from "@mantine/core"
import { AddCategoryGroupPopover } from "./AddCategoryGroupPopover"

const wrap = (ui: React.ReactElement) => render(<MantineProvider>{ui}</MantineProvider>)

const defaultProps = {
  onClose: () => {},
  onSubmit: async () => {},
  target: <Button>Add Group</Button>
}

describe("AddCategoryGroupPopover", () => {
  it("renders the dropdown with input when opened", () => {
    wrap(<AddCategoryGroupPopover {...defaultProps} opened={true} />)
    expect(screen.getByPlaceholderText("New category group")).toBeInTheDocument()
  })

  it("does not render dropdown content when closed", () => {
    wrap(<AddCategoryGroupPopover {...defaultProps} opened={false} />)
    expect(screen.queryByPlaceholderText("New category group")).not.toBeInTheDocument()
  })

  it("renders the trigger target", () => {
    wrap(<AddCategoryGroupPopover {...defaultProps} opened={false} />)
    expect(screen.getByRole("button", { name: "Add Group" })).toBeInTheDocument()
  })

  it("shows error when submitting with empty name", async () => {
    wrap(<AddCategoryGroupPopover {...defaultProps} opened={true} />)
    await userEvent.click(screen.getByRole("button", { name: "Save" }))
    expect(screen.getByText("Name is required")).toBeInTheDocument()
  })

  it("calls onSubmit with name when form is valid", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    wrap(<AddCategoryGroupPopover {...defaultProps} opened={true} onSubmit={onSubmit} />)
    await userEvent.type(screen.getByPlaceholderText("New category group"), "Fixed Bills")
    await userEvent.click(screen.getByRole("button", { name: "Save" }))
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({ name: "Fixed Bills" })
    })
  })

  it("calls onClose after successful submit", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    const onClose = vi.fn()
    wrap(<AddCategoryGroupPopover {...defaultProps} opened={true} onSubmit={onSubmit} onClose={onClose} />)
    await userEvent.type(screen.getByPlaceholderText("New category group"), "Test Group")
    await userEvent.click(screen.getByRole("button", { name: "Save" }))
    await waitFor(() => {
      expect(onClose).toHaveBeenCalled()
    })
  })

  it("shows error message when onSubmit throws", async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error("Duplicate name"))
    wrap(<AddCategoryGroupPopover {...defaultProps} opened={true} onSubmit={onSubmit} />)
    await userEvent.type(screen.getByPlaceholderText("New category group"), "Fixed Bills")
    await userEvent.click(screen.getByRole("button", { name: "Save" }))
    await waitFor(() => {
      expect(screen.getByText("Duplicate name")).toBeInTheDocument()
    })
  })

  it("submits on Enter key", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    wrap(<AddCategoryGroupPopover {...defaultProps} opened={true} onSubmit={onSubmit} />)
    const input = screen.getByPlaceholderText("New category group")
    await userEvent.type(input, "Bills{Enter}")
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({ name: "Bills" })
    })
  })

  it("calls onClose when Cancel button is clicked", async () => {
    const onClose = vi.fn()
    wrap(<AddCategoryGroupPopover {...defaultProps} opened={true} onClose={onClose} />)
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }))
    expect(onClose).toHaveBeenCalled()
  })
})
