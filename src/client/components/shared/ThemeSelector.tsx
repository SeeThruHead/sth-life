import { Group, SegmentedControl, Switch } from "@mantine/core"
import type { ThemeName, ColorMode } from "../../theme/themes"

export interface ThemeSelectorProps {
  themeName: ThemeName
  colorMode: ColorMode
  onThemeChange: (theme: ThemeName) => void
  onColorModeChange: (mode: ColorMode) => void
}

const colorOptions = [
  { label: "Green", value: "green" as const },
  { label: "Blue", value: "blue" as const },
  { label: "Lilac", value: "lilac" as const }
]

export const ThemeSelector = ({ themeName, colorMode, onThemeChange, onColorModeChange }: ThemeSelectorProps) => (
  <Group gap="sm" wrap="nowrap">
    <SegmentedControl size="xs" value={themeName} onChange={(v) => onThemeChange(v as ThemeName)} data={colorOptions} />
    <Switch
      size="sm"
      label="Dark"
      checked={colorMode === "dark"}
      onChange={(e) => onColorModeChange(e.currentTarget.checked ? "dark" : "light")}
      styles={{ label: { color: "inherit", paddingLeft: 6 } }}
    />
  </Group>
)
