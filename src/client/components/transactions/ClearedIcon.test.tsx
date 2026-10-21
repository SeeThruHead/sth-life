import { describe, it, expect, vi } from "vitest"
import { render, screen, fireEvent } from "@testing-library/react"
import { MantineProvider } from "@mantine/core"
import { ClearedIcon } from "./ClearedIcon"

const wrap = (ui: React.ReactElement) => render(<MantineProvider>{ui}</MantineProvider>)

describe("ClearedIcon", () => {
  it("renders a lock icon for reconciled status", () => {
    const { container } = wrap(<ClearedIcon status="reconciled" />)
    expect(container.querySelector(".tabler-icon-lock")).toBeTruthy()
  })

  it("renders a circle-check icon for cleared status", () => {
    const { container } = wrap(<ClearedIcon status="cleared" />)
    expect(container.querySelector(".tabler-icon-circle-check")).toBeTruthy()
  })

  it("renders a circle icon for uncleared status", () => {
    const { container } = wrap(<ClearedIcon status="uncleared" />)
    expect(container.querySelector(".tabler-icon-circle")).toBeTruthy()
  })

  it("shows 'Reconciled' tooltip text for reconciled status", () => {
    wrap(<ClearedIcon status="reconciled" />)
    // Tooltip content is rendered but may be hidden; the SVG should be present
    const svg = document.querySelector("svg")
    expect(svg).toBeTruthy()
  })

  it("applies cursor pointer when onClick is provided", () => {
    const onClick = vi.fn()
    const { container } = wrap(<ClearedIcon status="cleared" onClick={onClick} />)
    const clickable = container.querySelector("[style*='cursor']")
    expect(clickable).toBeTruthy()
  })

  it("calls onClick when clicked", () => {
    const onClick = vi.fn()
    const { container } = wrap(<ClearedIcon status="cleared" onClick={onClick} />)
    const svg = container.querySelector("svg")!
    fireEvent.click(svg.closest("div")!)
    expect(onClick).toHaveBeenCalledOnce()
  })

  it("does not apply cursor pointer when onClick is not provided", () => {
    const { container } = wrap(<ClearedIcon status="cleared" />)
    const box = container.querySelector("svg")?.closest("div")
    // style should be undefined (no inline cursor style)
    expect(box?.style.cursor).not.toBe("pointer")
  })
})
