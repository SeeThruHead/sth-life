import { useState } from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { ThemeSelector } from "./ThemeSelector"
import type { ThemeName, ColorMode } from "../../theme/themes"

const meta: Meta<typeof ThemeSelector> = {
  title: "Shared/ThemeSelector",
  component: ThemeSelector
}

export default meta

type Story = StoryObj<typeof ThemeSelector>

export const Interactive: Story = {
  render: () => {
    const [themeName, setThemeName] = useState<ThemeName>("green")
    const [colorMode, setColorMode] = useState<ColorMode>("light")

    return (
      <ThemeSelector
        themeName={themeName}
        colorMode={colorMode}
        onThemeChange={setThemeName}
        onColorModeChange={setColorMode}
      />
    )
  }
}
