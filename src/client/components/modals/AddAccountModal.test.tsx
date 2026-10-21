import { describe, it, expect, vi } from "vitest"
import { render, screen, fireEvent, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MantineProvider } from "@mantine/core"
import { AddAccountModal } from "./AddAccountModal"

const wrap = (ui: React.ReactElement) => render(<MantineProvider>{ui}</MantineProvider>)

describe("AddAccountModal", () => {
  it("renders the modal title when opened", () => {
    wrap(<AddAccountModal opened={true} onClose={() => {}} onSubmit={async () => {}} />)
    // "Add Account" appears both as modal title and button text
    expect(screen.getByRole("heading", { name: "Add Account" })).toBeInTheDocument()
  })

  it("renders the account name input", () => {
    wrap(<AddAccountModal opened={true} onClose={() => {}} onSubmit={async () => {}} />)
    expect(screen.getByLabelText("Account name")).toBeInTheDocument()
  })

  it("renders the current balance input", () => {
    wrap(<AddAccountModal opened={true} onClose={() => {}} onSubmit={async () => {}} />)
    expect(screen.getByLabelText("Current balance")).toBeInTheDocument()
  })

  it("does not render content when closed", () => {
    wrap(<AddAccountModal opened={false} onClose={() => {}} onSubmit={async () => {}} />)
    expect(screen.queryByText("Add Account")).not.toBeInTheDocument()
  })

  it("shows error when submitting with empty name", async () => {
    wrap(<AddAccountModal opened={true} onClose={() => {}} onSubmit={async () => {}} />)
    await userEvent.click(screen.getByRole("button", { name: "Add Account" }))
    expect(screen.getByText("Name is required")).toBeInTheDocument()
  })

  it("calls onSubmit with name and balance when form is valid", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    const onClose = vi.fn()
    wrap(<AddAccountModal opened={true} onClose={onClose} onSubmit={onSubmit} />)
    await userEvent.type(screen.getByLabelText("Account name"), "Main Checking")
    await userEvent.click(screen.getByRole("button", { name: "Add Account" }))
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        name: "Main Checking",
        balance: 0
      })
    })
  })

  it("calls onClose after successful submit", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    const onClose = vi.fn()
    wrap(<AddAccountModal opened={true} onClose={onClose} onSubmit={onSubmit} />)
    await userEvent.type(screen.getByLabelText("Account name"), "Test")
    await userEvent.click(screen.getByRole("button", { name: "Add Account" }))
    await waitFor(() => {
      expect(onClose).toHaveBeenCalled()
    })
  })

  it("shows error message when onSubmit throws", async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error("Server error"))
    wrap(<AddAccountModal opened={true} onClose={() => {}} onSubmit={onSubmit} />)
    await userEvent.type(screen.getByLabelText("Account name"), "Test Account")
    await userEvent.click(screen.getByRole("button", { name: "Add Account" }))
    await waitFor(() => {
      expect(screen.getByText("Server error")).toBeInTheDocument()
    })
  })
})
