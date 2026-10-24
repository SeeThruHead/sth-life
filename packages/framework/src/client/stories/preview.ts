import type { Preview } from "@storybook/html-vite"
import { defaultAppearance, looks, palettes } from "../theme/themes.ts"

const itemsOf = (items: ReadonlyArray<readonly [string, string]>) => items.map(([value, title]) => ({ value, title }))

export const globalTypes: Preview["globalTypes"] = {
  look: {
    description: "Style direction",
    toolbar: { title: "Style", icon: "component", items: itemsOf(looks), dynamicTitle: true }
  },
  palette: {
    description: "Colour palette",
    toolbar: { title: "Palette", icon: "paintbrush", items: itemsOf(palettes), dynamicTitle: true }
  },
  mode: {
    description: "Light or dark",
    toolbar: {
      title: "Theme",
      icon: "mirror",
      items: [
        { value: "light", title: "Light", icon: "sun" },
        { value: "dark", title: "Dark", icon: "moon" }
      ],
      dynamicTitle: true
    }
  }
}

export const initialGlobals: Preview["initialGlobals"] = { ...defaultAppearance }

export const parameters: Preview["parameters"] = {
  backgrounds: { disable: true },
  a11y: { test: "error", config: { rules: [{ id: "color-contrast", enabled: false }] } }
}
