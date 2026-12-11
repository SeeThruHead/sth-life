import {
  createTheme,
  MantineColorsTuple,
  MantineThemeOverride,
  CSSVariablesResolver,
  defaultVariantColorsResolver,
  VariantColorsResolver
} from "@mantine/core"

const expense: MantineColorsTuple = [
  "#fff5f5",
  "#ffe3e3",
  "#ffc9c9",
  "#ffa8a8",
  "#ff8787",
  "#ff6b6b",
  "#fa5252",
  "#f03e3e",
  "#e03131",
  "#c92a2a"
]

const income: MantineColorsTuple = [
  "#ebfbee",
  "#d3f9d8",
  "#b2f2bb",
  "#8ce99a",
  "#69db7c",
  "#51cf66",
  "#40c057",
  "#37b24d",
  "#2f9e44",
  "#2b8a3e"
]

const greenBrand: MantineColorsTuple = [
  "#e6fcf5",
  "#c3fae8",
  "#96f2d7",
  "#63e6be",
  "#38d9a9",
  "#20c997",
  "#12b886",
  "#0ca678",
  "#099268",
  "#087f5b"
]

const blueBrand: MantineColorsTuple = [
  "#e7f5ff",
  "#d0ebff",
  "#a5d8ff",
  "#74c0fc",
  "#4dabf7",
  "#339af0",
  "#228be6",
  "#1c7ed6",
  "#1971c2",
  "#1864ab"
]

const lilacBrand: MantineColorsTuple = [
  "#f3f0ff",
  "#e5dbff",
  "#d0bfff",
  "#b197fc",
  "#9775fa",
  "#845ef7",
  "#7950f2",
  "#7048e8",
  "#6741d9",
  "#5f3dc4"
]

const variantColorResolver: VariantColorsResolver = (input) => {
  if (input.variant === "primary") {
    return defaultVariantColorsResolver({ ...input, variant: "filled", color: "brand" })
  }

  if (input.variant === "secondary") {
    return defaultVariantColorsResolver({ ...input, variant: "outline", color: "brand" })
  }

  if (input.variant === "danger") {
    return defaultVariantColorsResolver({ ...input, variant: "filled", color: "red" })
  }

  if (input.variant === "danger-subtle") {
    return defaultVariantColorsResolver({ ...input, variant: "subtle", color: "red" })
  }

  if (input.variant === "warning") {
    return defaultVariantColorsResolver({ ...input, variant: "filled", color: "orange" })
  }

  return defaultVariantColorsResolver(input)
}

const baseConfig = {
  fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  headings: {
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    fontWeight: "600" as const
  },
  defaultRadius: "sm" as const,
  variantColorResolver,
  components: {
    Button: { defaultProps: { size: "sm" } },
    TextInput: { defaultProps: { size: "sm" } },
    Select: { defaultProps: { size: "sm" } },
    NumberInput: { defaultProps: { size: "sm" } }
  }
}

export type ThemeName = "green" | "blue" | "lilac"

export type ColorMode = "light" | "dark"

export const themes: Record<ThemeName, MantineThemeOverride> = {
  green: createTheme({
    ...baseConfig,
    primaryColor: "brand",
    colors: { brand: greenBrand, expense, income }
  }),
  blue: createTheme({
    ...baseConfig,
    primaryColor: "brand",
    colors: { brand: blueBrand, expense, income }
  }),
  lilac: createTheme({
    ...baseConfig,
    primaryColor: "brand",
    colors: { brand: lilacBrand, expense, income }
  })
}

// ─── Semantic color definitions per theme ─────────────────────

interface SemanticColors {
  successBg: string
  successColor: string
  successFilled: string
  warningBg: string
  warningColor: string
  warningFilled: string
  dangerBg: string
  dangerColor: string
  dangerFilled: string
  infoFilled: string
  selectedRowBg: string
  editingRowBg: string
  rtaPositiveBg: string
  rtaNegativeBg: string
}

const semanticByTheme: Record<ThemeName, SemanticColors> = {
  green: {
    successBg: "light-dark(var(--mantine-color-green-1), var(--mantine-color-green-9))",
    successColor: "light-dark(var(--mantine-color-green-8), var(--mantine-color-green-4))",
    successFilled: "light-dark(var(--mantine-color-green-6), var(--mantine-color-green-5))",
    warningBg: "light-dark(var(--mantine-color-yellow-1), var(--mantine-color-yellow-9))",
    warningColor: "light-dark(var(--mantine-color-yellow-9), var(--mantine-color-yellow-4))",
    warningFilled: "light-dark(var(--mantine-color-orange-5), var(--mantine-color-orange-4))",
    dangerBg: "light-dark(var(--mantine-color-red-1), var(--mantine-color-red-9))",
    dangerColor: "light-dark(var(--mantine-color-red-8), var(--mantine-color-red-4))",
    dangerFilled: "light-dark(var(--mantine-color-red-6), var(--mantine-color-red-5))",
    infoFilled: "light-dark(var(--mantine-color-blue-5), var(--mantine-color-blue-4))",
    selectedRowBg: "light-dark(var(--mantine-color-brand-0), rgba(32, 201, 151, 0.15))",
    editingRowBg: "light-dark(var(--mantine-color-brand-0), rgba(32, 201, 151, 0.1))",
    rtaPositiveBg: "light-dark(#4a7c59, #2f9e44)",
    rtaNegativeBg: "light-dark(#c0392b, #e74c3c)"
  },
  blue: {
    successBg: "light-dark(var(--mantine-color-teal-1), var(--mantine-color-teal-9))",
    successColor: "light-dark(var(--mantine-color-teal-8), var(--mantine-color-teal-4))",
    successFilled: "light-dark(var(--mantine-color-teal-6), var(--mantine-color-teal-5))",
    warningBg: "light-dark(var(--mantine-color-yellow-1), var(--mantine-color-yellow-9))",
    warningColor: "light-dark(var(--mantine-color-yellow-9), var(--mantine-color-yellow-4))",
    warningFilled: "light-dark(var(--mantine-color-orange-5), var(--mantine-color-orange-4))",
    dangerBg: "light-dark(var(--mantine-color-red-1), var(--mantine-color-red-9))",
    dangerColor: "light-dark(var(--mantine-color-red-8), var(--mantine-color-red-4))",
    dangerFilled: "light-dark(var(--mantine-color-red-6), var(--mantine-color-red-5))",
    infoFilled: "light-dark(var(--mantine-color-blue-5), var(--mantine-color-blue-4))",
    selectedRowBg: "light-dark(var(--mantine-color-brand-0), rgba(34, 139, 230, 0.15))",
    editingRowBg: "light-dark(var(--mantine-color-brand-0), rgba(34, 139, 230, 0.1))",
    rtaPositiveBg: "light-dark(#1c7ed6, #1971c2)",
    rtaNegativeBg: "light-dark(#c0392b, #e74c3c)"
  },
  lilac: {
    successBg: "light-dark(var(--mantine-color-green-1), var(--mantine-color-green-9))",
    successColor: "light-dark(var(--mantine-color-green-8), var(--mantine-color-green-4))",
    successFilled: "light-dark(var(--mantine-color-green-6), var(--mantine-color-green-5))",
    warningBg: "light-dark(var(--mantine-color-yellow-1), var(--mantine-color-yellow-9))",
    warningColor: "light-dark(var(--mantine-color-yellow-9), var(--mantine-color-yellow-4))",
    warningFilled: "light-dark(var(--mantine-color-orange-5), var(--mantine-color-orange-4))",
    dangerBg: "light-dark(var(--mantine-color-red-1), var(--mantine-color-red-9))",
    dangerColor: "light-dark(var(--mantine-color-red-8), var(--mantine-color-red-4))",
    dangerFilled: "light-dark(var(--mantine-color-red-6), var(--mantine-color-red-5))",
    infoFilled: "light-dark(var(--mantine-color-violet-5), var(--mantine-color-violet-4))",
    selectedRowBg: "light-dark(var(--mantine-color-brand-0), rgba(121, 80, 242, 0.15))",
    editingRowBg: "light-dark(var(--mantine-color-brand-0), rgba(121, 80, 242, 0.1))",
    rtaPositiveBg: "light-dark(#7048e8, #6741d9)",
    rtaNegativeBg: "light-dark(#c0392b, #e74c3c)"
  }
}

export function createCssVariablesResolver(themeName: ThemeName): CSSVariablesResolver {
  return () => {
    const s = semanticByTheme[themeName]

    return {
      variables: {
        // Surface vars
        "--budget-surface-bg": "light-dark(white, var(--mantine-color-dark-7))",
        "--budget-header-bg": "light-dark(white, var(--mantine-color-dark-7))",
        "--budget-surface-border": "light-dark(var(--mantine-color-gray-2), var(--mantine-color-dark-4))",
        "--budget-surface-border-strong": "light-dark(var(--mantine-color-gray-3), var(--mantine-color-dark-3))",
        "--budget-surface-hover": "light-dark(var(--mantine-color-gray-0), var(--mantine-color-dark-5))",
        "--budget-surface-muted-text": "light-dark(var(--mantine-color-gray-6), var(--mantine-color-dark-2))",
        "--budget-surface-group-bg": "light-dark(var(--mantine-color-gray-1), var(--mantine-color-dark-6))",
        "--budget-shadow": "light-dark(rgba(0,0,0,0.15), rgba(0,0,0,0.4))",

        // Semantic vars
        "--budget-success-bg": s.successBg,
        "--budget-success-color": s.successColor,
        "--budget-success-filled": s.successFilled,
        "--budget-warning-bg": s.warningBg,
        "--budget-warning-color": s.warningColor,
        "--budget-warning-filled": s.warningFilled,
        "--budget-danger-bg": s.dangerBg,
        "--budget-danger-color": s.dangerColor,
        "--budget-danger-filled": s.dangerFilled,
        "--budget-info-filled": s.infoFilled,

        // Brand vars
        "--budget-selected-row-bg": s.selectedRowBg,
        "--budget-editing-row-bg": s.editingRowBg,
        "--budget-rta-positive-bg": s.rtaPositiveBg,
        "--budget-rta-negative-bg": s.rtaNegativeBg,

        // Sidebar vars (always dark)
        "--sidebar-bg": "var(--mantine-color-dark-7)",
        "--sidebar-text": "rgba(255,255,255,0.85)",
        "--sidebar-text-muted": "rgba(255,255,255,0.45)",
        "--sidebar-text-active": "white",
        "--sidebar-border": "rgba(255,255,255,0.08)",
        "--sidebar-hover": "rgba(255,255,255,0.12)",
        "--sidebar-active": "rgba(255,255,255,0.15)",
        "--sidebar-negative-balance": "#ff6b6b"
      },
      light: {},
      dark: {}
    }
  }
}
