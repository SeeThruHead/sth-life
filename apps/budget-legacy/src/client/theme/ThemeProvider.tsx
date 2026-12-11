import React, { createContext, useContext, useState, useCallback, useMemo } from "react"
import { MantineProvider } from "@mantine/core"
import { themes, createCssVariablesResolver, type ThemeName, type ColorMode } from "./themes"

interface ThemeContextValue {
  themeName: ThemeName
  setThemeName: (name: ThemeName) => void
  colorMode: ColorMode
  setColorMode: (mode: ColorMode) => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

export interface ThemeProviderProps {
  defaultTheme?: ThemeName
  defaultColorMode?: ColorMode
  children: React.ReactNode
}

export const ThemeProvider = ({ defaultTheme = "green", defaultColorMode = "light", children }: ThemeProviderProps) => {
  const [themeName, setThemeNameState] = useState<ThemeName>(defaultTheme)
  const [colorMode, setColorModeState] = useState<ColorMode>(defaultColorMode)
  const setThemeName = useCallback((name: ThemeName) => setThemeNameState(name), [])
  const setColorMode = useCallback((mode: ColorMode) => setColorModeState(mode), [])
  const cssVariablesResolver = useMemo(() => createCssVariablesResolver(themeName), [themeName])

  return (
    <ThemeContext.Provider value={{ themeName, setThemeName, colorMode, setColorMode }}>
      <MantineProvider
        theme={themes[themeName]}
        forceColorScheme={colorMode}
        cssVariablesResolver={cssVariablesResolver}
      >
        {children}
      </MantineProvider>
    </ThemeContext.Provider>
  )
}

export const useTheme = (): ThemeContextValue => {
  const ctx = useContext(ThemeContext)

  if (!ctx) {
    throw new Error("useTheme must be used within a ThemeProvider")
  }

  return ctx
}
