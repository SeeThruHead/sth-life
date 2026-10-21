import { describe, it, expect, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MantineProvider } from "@mantine/core"
import { ThemeSelector } from "./ThemeSelector"
import { theme } from "../../theme/theme"

const renderWithMantine = (ui: React.ReactElement) => render(<MantineProvider theme={theme}>{ui}</MantineProvider>)

describe("ThemeSelector", () => {
  it("renders all 3 color options and dark mode switch", () => {
    renderWithMantine(
      <ThemeSelector themeName="green" colorMode="light" onThemeChange={() => {}} onColorModeChange={() => {}} />
    )
    expect(screen.getByText("Green")).toBeDefined()
    expect(screen.getByText("Blue")).toBeDefined()
    expect(screen.getByText("Lilac")).toBeDefined()
    expect(screen.getByText("Dark")).toBeDefined()
  })

  it("calls onThemeChange with correct ThemeName on click", async () => {
    const onThemeChange = vi.fn()
    const user = userEvent.setup()
    renderWithMantine(
      <ThemeSelector themeName="green" colorMode="light" onThemeChange={onThemeChange} onColorModeChange={() => {}} />
    )

    await user.click(screen.getByText("Blue"))
    expect(onThemeChange).toHaveBeenCalledWith("blue")

    await user.click(screen.getByText("Lilac"))
    expect(onThemeChange).toHaveBeenCalledWith("lilac")
  })

  it("calls onColorModeChange when dark mode switch is toggled", async () => {
    const onColorModeChange = vi.fn()
    const user = userEvent.setup()
    renderWithMantine(
      <ThemeSelector
        themeName="green"
        colorMode="light"
        onThemeChange={() => {}}
        onColorModeChange={onColorModeChange}
      />
    )

    const toggle = screen.getByRole("switch")
    await user.click(toggle)
    expect(onColorModeChange).toHaveBeenCalledWith("dark")
  })

  it("reflects current theme value as selected", () => {
    renderWithMantine(
      <ThemeSelector themeName="lilac" colorMode="light" onThemeChange={() => {}} onColorModeChange={() => {}} />
    )
    const lilacLabel = screen.getByText("Lilac")
    const control = lilacLabel.closest("label")
    expect(control?.getAttribute("data-active")).not.toBeNull()
  })

  it("shows dark mode switch as checked when colorMode is dark", () => {
    renderWithMantine(
      <ThemeSelector themeName="green" colorMode="dark" onThemeChange={() => {}} onColorModeChange={() => {}} />
    )
    const toggle = screen.getByRole("switch") as HTMLInputElement
    expect(toggle.checked).toBe(true)
  })
})
