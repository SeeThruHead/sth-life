import { describe, it, expect, vi } from "vitest"
import { render, screen, fireEvent } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MantineProvider } from "@mantine/core"
import { MoneyInput } from "./MoneyInput"

const wrap = (ui: React.ReactElement) => render(<MantineProvider>{ui}</MantineProvider>)

describe("MoneyInput", () => {
  it("renders in display mode showing the formatted value", () => {
    wrap(<MoneyInput value={1234.56} onChange={() => {}} />)
    const input = screen.getByRole("textbox") as HTMLInputElement
    expect(input.value).toBe("$1,234.56")
  })

  it("displays $0.00 for zero value", () => {
    wrap(<MoneyInput value={0} onChange={() => {}} />)
    const input = screen.getByRole("textbox") as HTMLInputElement
    expect(input.value).toBe("$0.00")
  })

  it("is read-only in display mode", () => {
    wrap(<MoneyInput value={100} onChange={() => {}} />)
    const input = screen.getByRole("textbox") as HTMLInputElement
    expect(input.readOnly).toBe(true)
  })

  it("enters edit mode on click and shows an empty input", async () => {
    wrap(<MoneyInput value={500} onChange={() => {}} />)
    await userEvent.click(screen.getByRole("textbox"))
    const input = screen.getByRole("textbox") as HTMLInputElement
    expect(input.value).toBe("")
    expect(input.readOnly).toBe(false)
  })

  it("shows the current value as placeholder when editing", async () => {
    wrap(<MoneyInput value={500} onChange={() => {}} />)
    await userEvent.click(screen.getByRole("textbox"))
    const input = screen.getByRole("textbox") as HTMLInputElement
    expect(input.placeholder).toBe("$500.00")
  })

  it("calls onChange with an absolute value on Enter", async () => {
    const onChange = vi.fn()
    wrap(<MoneyInput value={100} onChange={onChange} />)
    await userEvent.click(screen.getByRole("textbox"))
    await userEvent.type(screen.getByRole("textbox"), "250")
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter" })
    expect(onChange).toHaveBeenCalledWith(250)
  })

  it("calls onCommit on Enter", async () => {
    const onChange = vi.fn()
    const onCommit = vi.fn()
    wrap(<MoneyInput value={100} onChange={onChange} onCommit={onCommit} />)
    await userEvent.click(screen.getByRole("textbox"))
    await userEvent.type(screen.getByRole("textbox"), "300")
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter" })
    expect(onCommit).toHaveBeenCalledWith(300)
  })

  it("resolves relative +expression", async () => {
    const onChange = vi.fn()
    wrap(<MoneyInput value={100} onChange={onChange} />)
    await userEvent.click(screen.getByRole("textbox"))
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "+50" } })
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter" })
    expect(onChange).toHaveBeenCalledWith(150)
  })

  it("resolves relative -expression", async () => {
    const onChange = vi.fn()
    wrap(<MoneyInput value={100} onChange={onChange} />)
    await userEvent.click(screen.getByRole("textbox"))
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "-25" } })
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter" })
    expect(onChange).toHaveBeenCalledWith(75)
  })

  it("does not call onChange for empty input on Enter", async () => {
    const onChange = vi.fn()
    wrap(<MoneyInput value={100} onChange={onChange} />)
    await userEvent.click(screen.getByRole("textbox"))
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter" })
    expect(onChange).not.toHaveBeenCalled()
  })

  it("cancels on Escape without calling onChange", async () => {
    const onChange = vi.fn()
    wrap(<MoneyInput value={100} onChange={onChange} />)
    await userEvent.click(screen.getByRole("textbox"))
    await userEvent.type(screen.getByRole("textbox"), "999")
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Escape" })
    expect(onChange).not.toHaveBeenCalled()
  })

  it("commits value on blur", async () => {
    const onChange = vi.fn()
    wrap(<MoneyInput value={100} onChange={onChange} />)
    await userEvent.click(screen.getByRole("textbox"))
    await userEvent.type(screen.getByRole("textbox"), "200")
    fireEvent.blur(screen.getByRole("textbox"))
    expect(onChange).toHaveBeenCalledWith(200)
  })
})
