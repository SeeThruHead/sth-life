import { describe, it, expect } from "vitest"
import { render } from "@testing-library/react"
import { MantineProvider } from "@mantine/core"
import { TargetProgressBar } from "./TargetProgressBar"

const wrap = (ui: React.ReactElement) => render(<MantineProvider>{ui}</MantineProvider>)

const getSegments = (container: HTMLElement) => {
  const track = container.querySelector('[data-testid="progress-track"]')!

  return {
    solidGreen: track.querySelector('[data-testid="segment-solid-green"]') as HTMLElement | null,
    stripedGreen: track.querySelector('[data-testid="segment-striped-green"]') as HTMLElement | null,
    stripedRed: track.querySelector('[data-testid="segment-striped-red"]') as HTMLElement | null,
    all: track.querySelectorAll('[data-testid^="segment-"]')
  }
}

describe("TargetProgressBar", () => {
  it("1. Empty (assigned=0, spent=0): just empty track", () => {
    const { container } = wrap(<TargetProgressBar assigned={0} spent={0} />)
    const { all } = getSegments(container)
    expect(all.length).toBe(0)
  })

  it("2. Partially spent, no target (assigned=5000, spent=1000): solid green 80%, striped green 20%", () => {
    const { container } = wrap(<TargetProgressBar assigned={5000} spent={1000} />)
    const { solidGreen, stripedGreen, stripedRed, all } = getSegments(container)
    expect(all.length).toBe(2)
    expect(solidGreen!.style.width).toBe("80%")
    expect(stripedGreen!.style.width).toBe("20%")
    expect(stripedRed).toBeNull()
  })

  it("3. Fully spent, no target (assigned=5000, spent=5000): striped green 100%", () => {
    const { container } = wrap(<TargetProgressBar assigned={5000} spent={5000} />)
    const { solidGreen, stripedGreen, stripedRed, all } = getSegments(container)
    expect(all.length).toBe(1)
    expect(solidGreen).toBeNull()
    expect(stripedGreen!.style.width).toBe("100%")
    expect(stripedRed).toBeNull()
  })

  it("4. Overspent, no target (assigned=500, spent=1000): striped green 50%, striped red 50%", () => {
    const { container } = wrap(<TargetProgressBar assigned={500} spent={1000} />)
    const { solidGreen, stripedGreen, stripedRed, all } = getSegments(container)
    expect(all.length).toBe(2)
    expect(solidGreen).toBeNull()
    expect(stripedGreen!.style.width).toBe("50%")
    expect(stripedRed!.style.width).toBe("50%")
  })

  it("5. With target larger than both (assigned=500, spent=1000, target=10000): striped green 5%, striped red 5%", () => {
    const { container } = wrap(<TargetProgressBar assigned={500} spent={1000} target={10000} />)
    const { solidGreen, stripedGreen, stripedRed, all } = getSegments(container)
    expect(all.length).toBe(2)
    expect(solidGreen).toBeNull()
    expect(stripedGreen!.style.width).toBe("5%")
    expect(stripedRed!.style.width).toBe("5%")
  })

  it("6. With target smaller than spent (assigned=500, spent=1000, target=150): same as overspent no target", () => {
    const { container } = wrap(<TargetProgressBar assigned={500} spent={1000} target={150} />)
    const { solidGreen, stripedGreen, stripedRed, all } = getSegments(container)
    expect(all.length).toBe(2)
    expect(solidGreen).toBeNull()
    expect(stripedGreen!.style.width).toBe("50%")
    expect(stripedRed!.style.width).toBe("50%")
  })

  it("7. Funded, nothing spent (assigned=500, spent=0): solid green 100%", () => {
    const { container } = wrap(<TargetProgressBar assigned={500} spent={0} />)
    const { solidGreen, stripedGreen, stripedRed, all } = getSegments(container)
    expect(all.length).toBe(1)
    expect(solidGreen!.style.width).toBe("100%")
    expect(stripedGreen).toBeNull()
    expect(stripedRed).toBeNull()
  })

  it("8. With target, underfunded, no spending (assigned=100, spent=0, target=500): solid green 20%", () => {
    const { container } = wrap(<TargetProgressBar assigned={100} spent={0} target={500} />)
    const { solidGreen, stripedGreen, stripedRed, all } = getSegments(container)
    expect(all.length).toBe(1)
    expect(solidGreen!.style.width).toBe("20%")
    expect(stripedGreen).toBeNull()
    expect(stripedRed).toBeNull()
  })
})
