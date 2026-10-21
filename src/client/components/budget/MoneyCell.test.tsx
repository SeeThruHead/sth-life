import { describe, it, expect, vi } from "vitest"
import { render, screen, fireEvent } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MantineProvider } from "@mantine/core"
import { MoneyCell } from "./MoneyCell"

const wrap = (ui: React.ReactElement) => render(<MantineProvider>{ui}</MantineProvider>)

describe("MoneyCell", () => {
  describe("display mode", () => {
    it("shows formatted dollar value", () => {
      wrap(<MoneyCell value={1200} onChange={() => {}} />)
      expect(screen.getByText("$1,200.00")).toBeInTheDocument()
    })
    it("shows $0.00 for zero", () => {
      wrap(<MoneyCell value={0} onChange={() => {}} />)
      expect(screen.getByText("$0.00")).toBeInTheDocument()
    })
    it("shows negative values", () => {
      wrap(<MoneyCell value={-50} onChange={() => {}} />)
      expect(screen.getByText("-$50.00")).toBeInTheDocument()
    })
    it("does not show an input", () => {
      wrap(<MoneyCell value={100} onChange={() => {}} />)
      expect(screen.queryByRole("textbox")).toBeNull()
    })
    it("readOnly prevents editing on click", async () => {
      wrap(<MoneyCell value={100} onChange={() => {}} readOnly />)
      await userEvent.click(screen.getByText("$100.00"))
      expect(screen.queryByRole("textbox")).toBeNull()
    })
  })
  describe("entering edit mode", () => {
    it("click shows an input", async () => {
      wrap(<MoneyCell value={400} onChange={() => {}} />)
      await userEvent.click(screen.getByText("$400.00"))
      expect(screen.getByRole("textbox")).toBeInTheDocument()
    })
    it("input starts empty with placeholder showing current value", async () => {
      wrap(<MoneyCell value={400} onChange={() => {}} />)
      await userEvent.click(screen.getByText("$400.00"))
      const input = screen.getByRole("textbox") as HTMLInputElement
      expect(input.value).toBe("")
      expect(input.placeholder).toBe("400.00")
    })
  })
  describe("absolute value", () => {
    it("typing a number and pressing Enter saves that value", async () => {
      const onChange = vi.fn()
      wrap(<MoneyCell value={400} onChange={onChange} />)
      await userEvent.click(screen.getByText("$400.00"))
      await userEvent.type(screen.getByRole("textbox"), "250{Enter}")
      expect(onChange).toHaveBeenCalledWith(250)
    })
    it("empty input saves as 0", async () => {
      const onChange = vi.fn()
      wrap(<MoneyCell value={400} onChange={onChange} />)
      await userEvent.click(screen.getByText("$400.00"))
      fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter" })
      expect(onChange).toHaveBeenCalledWith(0)
    })
  })
  describe("relative expressions", () => {
    it("+100 adds to current value", async () => {
      const onChange = vi.fn()
      wrap(<MoneyCell value={400} onChange={onChange} />)
      await userEvent.click(screen.getByText("$400.00"))
      fireEvent.change(screen.getByRole("textbox"), { target: { value: "+100" } })
      fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter" })
      expect(onChange).toHaveBeenCalledWith(500)
    })
    it("-200 subtracts from current value", async () => {
      const onChange = vi.fn()
      wrap(<MoneyCell value={400} onChange={onChange} />)
      await userEvent.click(screen.getByText("$400.00"))
      fireEvent.change(screen.getByRole("textbox"), { target: { value: "-200" } })
      fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter" })
      expect(onChange).toHaveBeenCalledWith(200)
    })
    it("/0 is invalid — does not call onChange", async () => {
      const onChange = vi.fn()
      wrap(<MoneyCell value={400} onChange={onChange} />)
      await userEvent.click(screen.getByText("$400.00"))
      fireEvent.change(screen.getByRole("textbox"), { target: { value: "/0" } })
      fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter" })
      expect(onChange).not.toHaveBeenCalled()
    })
  })
  describe("cancel", () => {
    it("Escape closes editor without saving", async () => {
      const onChange = vi.fn()
      wrap(<MoneyCell value={400} onChange={onChange} />)
      await userEvent.click(screen.getByText("$400.00"))
      await userEvent.type(screen.getByRole("textbox"), "999")
      fireEvent.keyDown(screen.getByRole("textbox"), { key: "Escape" })
      expect(onChange).not.toHaveBeenCalled()
      expect(screen.getByText("$400.00")).toBeInTheDocument()
    })
  })
  describe("blur", () => {
    it("blurring the input saves the value", async () => {
      const onChange = vi.fn()
      wrap(<MoneyCell value={400} onChange={onChange} />)
      await userEvent.click(screen.getByText("$400.00"))
      await userEvent.type(screen.getByRole("textbox"), "600")
      fireEvent.blur(screen.getByRole("textbox"))
      expect(onChange).toHaveBeenCalledWith(600)
    })
  })
})
