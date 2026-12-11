import { useState } from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { MantineProvider } from "@mantine/core"
import { AppLayout } from "../layout/AppLayout"
import { PureSidebar } from "../sidebar/PureSidebar"
import { PureBudgetPage } from "../budget/PureBudgetPage"
import { ThemeSelector } from "../shared/ThemeSelector"
import { useBudgetStoryState } from "../budget/useBudgetStoryState"
import { sidebarAccounts } from "./_sidebarData"
import { themes, createCssVariablesResolver } from "../../theme/themes"
import type { ThemeName, ColorMode } from "../../theme/themes"

const meta: Meta = {
  title: "Full Pages/Budget",
  parameters: { layout: "fullscreen" }
}

export default meta

type Story = StoryObj

const FullBudgetPageRender = () => {
  const [themeName, setThemeName] = useState<ThemeName>("green")
  const [colorMode, setColorMode] = useState<ColorMode>("light")
  const state = useBudgetStoryState()

  return (
    <MantineProvider
      theme={themes[themeName]}
      forceColorScheme={colorMode}
      cssVariablesResolver={createCssVariablesResolver(themeName)}
    >
      <AppLayout
        sidebar={
          <PureSidebar
            budgetName="My Budget"
            accounts={sidebarAccounts}
            activePath="/budget"
            onAddAccountClick={() => console.log("Add account")}
            footer={
              <ThemeSelector
                themeName={themeName}
                colorMode={colorMode}
                onThemeChange={setThemeName}
                onColorModeChange={setColorMode}
              />
            }
          />
        }
      >
        <PureBudgetPage
          {...state}
          loading={false}
          onAddGroup={() => console.log("Add group")}
          onAddCategory={(group) => console.log("Add category", group)}
        />
      </AppLayout>
    </MantineProvider>
  )
}

export const Default: Story = {
  render: () => <FullBudgetPageRender />
}
