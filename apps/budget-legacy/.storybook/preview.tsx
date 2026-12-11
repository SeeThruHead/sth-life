import React from "react"
import { MantineProvider } from "@mantine/core"
import { themes, createCssVariablesResolver } from "../src/client/theme/themes"
import type { ThemeName, ColorMode } from "../src/client/theme/themes"
import "@mantine/core/styles.css"
import "@mantine/dates/styles.css"
import type { Preview } from "@storybook/react-vite"

const preview: Preview = {
  globalTypes: {
    themeColor: {
      description: "Theme color",
      toolbar: {
        title: "Color",
        icon: "paintbrush",
        items: [
          { value: "green", title: "Green" },
          { value: "blue", title: "Blue" },
          { value: "lilac", title: "Lilac" }
        ],
        dynamicTitle: true
      }
    },
    colorMode: {
      description: "Color mode",
      toolbar: {
        title: "Mode",
        icon: "mirror",
        items: [
          { value: "light", title: "Light" },
          { value: "dark", title: "Dark" }
        ],
        dynamicTitle: true
      }
    }
  },
  initialGlobals: {
    themeColor: "green",
    colorMode: "light"
  },
  decorators: [
    (Story, context) => {
      const themeName = (context.globals.themeColor || "green") as ThemeName
      const colorMode = (context.globals.colorMode || "light") as ColorMode

      return (
        <MantineProvider
          theme={themes[themeName]}
          forceColorScheme={colorMode}
          cssVariablesResolver={createCssVariablesResolver(themeName)}
        >
          <Story />
        </MantineProvider>
      )
    }
  ]
}

export default preview
