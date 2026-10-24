import * as stylex from "@stylexjs/stylex"
import { Appearance, Look, Mode, Palette, defaultAppearance } from "../../domains/identity/Preferences.ts"
import { colors, shape } from "./tokens.stylex.ts"

export { Appearance, Look, Mode, Palette, defaultAppearance }

export const looks: ReadonlyArray<readonly [Look, string]> = [
  ["soft", "Soft"],
  ["crisp", "Crisp"],
  ["calm", "Calm"]
]

export const palettes: ReadonlyArray<readonly [Palette, string]> = [
  ["linen", "Linen"],
  ["ember", "Ember"],
  ["tide", "Tide"],
  ["moss", "Moss"],
  ["dusk", "Dusk"],
  ["graphite", "Graphite"],
  ["bloom", "Bloom"],
  ["ynab", "YNAB"]
]

const linenLight = stylex.createTheme(colors, {
  bg: "#F7F3EC",
  surface: "#FFFDF9",
  raised: "#FFFFFF",
  ink: "#2B2620",
  inkSoft: "#6B6257",
  inkFaint: "#8C8478",
  line: "#ECE5D9",
  accent: "#5E7F64",
  accentInk: "#FFFFFF",
  empty: "#EAE3D6",
  shadow: "0 1px 2px rgba(60, 40, 20, 0.05), 0 8px 24px rgba(60, 40, 20, 0.06)",
  sage: "#6F9277",
  clay: "#C47656",
  sky: "#6A90B6",
  plum: "#977AA6",
  sand: "#C29A4E",
  rose: "#C27A8C",
  rail: "#FFFDF9",
  railInk: "#2B2620",
  railInkSoft: "#6B6257",
  railInkFaint: "#8C8478",
  railHover: "#EAE3D6"
})

const linenDark = stylex.createTheme(colors, {
  bg: "#1A1815",
  surface: "#23201C",
  raised: "#2B2722",
  ink: "#F2ECE2",
  inkSoft: "#B5AB9C",
  inkFaint: "#8F8679",
  line: "#332E28",
  accent: "#8FB495",
  accentInk: "#14231A",
  empty: "#302B25",
  shadow: "0 1px 0 rgba(255, 255, 255, 0.03)",
  sage: "#8FB495",
  clay: "#E0957A",
  sky: "#8DB1D6",
  plum: "#B79AC4",
  sand: "#DDBB75",
  rose: "#E09AAB",
  rail: "#23201C",
  railInk: "#F2ECE2",
  railInkSoft: "#B5AB9C",
  railInkFaint: "#8F8679",
  railHover: "#302B25"
})

const emberLight = stylex.createTheme(colors, {
  bg: "#FBF4EE",
  surface: "#FFFAF6",
  raised: "#FFFFFF",
  ink: "#33201A",
  inkSoft: "#765A50",
  inkFaint: "#9A7F75",
  line: "#F0E2D8",
  accent: "#C2593A",
  accentInk: "#FFFFFF",
  empty: "#F1E1D6",
  shadow: "0 1px 2px rgba(90, 40, 20, 0.06), 0 8px 24px rgba(90, 40, 20, 0.07)",
  sage: "#7E9A6A",
  clay: "#C2593A",
  sky: "#5F8FB0",
  plum: "#9C6B93",
  sand: "#D49A3D",
  rose: "#D0697A",
  rail: "#FFFAF6",
  railInk: "#33201A",
  railInkSoft: "#765A50",
  railInkFaint: "#9A7F75",
  railHover: "#F1E1D6"
})

const emberDark = stylex.createTheme(colors, {
  bg: "#1C1411",
  surface: "#261B17",
  raised: "#2F221D",
  ink: "#F7E9E1",
  inkSoft: "#C4A99D",
  inkFaint: "#977C71",
  line: "#3A2A24",
  accent: "#EE8A68",
  accentInk: "#2A120A",
  empty: "#35251F",
  shadow: "0 1px 0 rgba(255, 255, 255, 0.03)",
  sage: "#A7C08F",
  clay: "#EE8A68",
  sky: "#88B5D4",
  plum: "#C795BD",
  sand: "#EBBE6E",
  rose: "#F097A6",
  rail: "#261B17",
  railInk: "#F7E9E1",
  railInkSoft: "#C4A99D",
  railInkFaint: "#977C71",
  railHover: "#35251F"
})

const tideLight = stylex.createTheme(colors, {
  bg: "#F1F5F8",
  surface: "#FBFDFE",
  raised: "#FFFFFF",
  ink: "#16232E",
  inkSoft: "#4F6273",
  inkFaint: "#758797",
  line: "#DFE7EE",
  accent: "#2F6F9F",
  accentInk: "#FFFFFF",
  empty: "#DFE8EF",
  shadow: "0 1px 2px rgba(20, 50, 80, 0.06), 0 8px 24px rgba(20, 50, 80, 0.07)",
  sage: "#5E9C8A",
  clay: "#D07A5E",
  sky: "#2F6F9F",
  plum: "#7B76B8",
  sand: "#C6A253",
  rose: "#C87591",
  rail: "#FBFDFE",
  railInk: "#16232E",
  railInkSoft: "#4F6273",
  railInkFaint: "#758797",
  railHover: "#DFE8EF"
})

const tideDark = stylex.createTheme(colors, {
  bg: "#0E161D",
  surface: "#152029",
  raised: "#1B2833",
  ink: "#E6EEF4",
  inkSoft: "#9DB0C0",
  inkFaint: "#74889A",
  line: "#233240",
  accent: "#6FB0E0",
  accentInk: "#08202F",
  empty: "#1E2C38",
  shadow: "0 1px 0 rgba(255, 255, 255, 0.03)",
  sage: "#7FC3AE",
  clay: "#EB9C80",
  sky: "#6FB0E0",
  plum: "#A6A1E0",
  sand: "#E2C47A",
  rose: "#E79BB5",
  rail: "#152029",
  railInk: "#E6EEF4",
  railInkSoft: "#9DB0C0",
  railInkFaint: "#74889A",
  railHover: "#1E2C38"
})

const mossLight = stylex.createTheme(colors, {
  bg: "#F2F4EC",
  surface: "#FBFCF7",
  raised: "#FFFFFF",
  ink: "#1F2619",
  inkSoft: "#56624A",
  inkFaint: "#7B8670",
  line: "#E1E6D6",
  accent: "#4F7A3A",
  accentInk: "#FFFFFF",
  empty: "#E2E8D5",
  shadow: "0 1px 2px rgba(40, 60, 20, 0.06), 0 8px 24px rgba(40, 60, 20, 0.07)",
  sage: "#4F7A3A",
  clay: "#B9714B",
  sky: "#4F8C9A",
  plum: "#8A6E97",
  sand: "#B7983F",
  rose: "#B86B7B",
  rail: "#FBFCF7",
  railInk: "#1F2619",
  railInkSoft: "#56624A",
  railInkFaint: "#7B8670",
  railHover: "#E2E8D5"
})

const mossDark = stylex.createTheme(colors, {
  bg: "#131710",
  surface: "#1A2016",
  raised: "#21281C",
  ink: "#EAEFE2",
  inkSoft: "#A9B59C",
  inkFaint: "#808C74",
  line: "#2A3323",
  accent: "#9BC57E",
  accentInk: "#142010",
  empty: "#252E1F",
  shadow: "0 1px 0 rgba(255, 255, 255, 0.03)",
  sage: "#9BC57E",
  clay: "#DE9C78",
  sky: "#82BCC9",
  plum: "#B89CC6",
  sand: "#D8BC6A",
  rose: "#DE99A8",
  rail: "#1A2016",
  railInk: "#EAEFE2",
  railInkSoft: "#A9B59C",
  railInkFaint: "#808C74",
  railHover: "#252E1F"
})

const duskLight = stylex.createTheme(colors, {
  bg: "#F5F2F8",
  surface: "#FDFBFE",
  raised: "#FFFFFF",
  ink: "#241D2E",
  inkSoft: "#625872",
  inkFaint: "#887E97",
  line: "#E7E1EE",
  accent: "#6D55A8",
  accentInk: "#FFFFFF",
  empty: "#E8E2F0",
  shadow: "0 1px 2px rgba(50, 30, 80, 0.06), 0 8px 24px rgba(50, 30, 80, 0.07)",
  sage: "#6E9A86",
  clay: "#C97A66",
  sky: "#5E86C2",
  plum: "#6D55A8",
  sand: "#C29B55",
  rose: "#C66E9A",
  rail: "#FDFBFE",
  railInk: "#241D2E",
  railInkSoft: "#625872",
  railInkFaint: "#887E97",
  railHover: "#E8E2F0"
})

const duskDark = stylex.createTheme(colors, {
  bg: "#16121D",
  surface: "#1E1928",
  raised: "#262031",
  ink: "#EEE8F6",
  inkSoft: "#B3A8C6",
  inkFaint: "#887D9C",
  line: "#2F283C",
  accent: "#A993E6",
  accentInk: "#1C1236",
  empty: "#2A2336",
  shadow: "0 1px 0 rgba(255, 255, 255, 0.03)",
  sage: "#93C2AC",
  clay: "#E9A08D",
  sky: "#8FB0EA",
  plum: "#A993E6",
  sand: "#E0C083",
  rose: "#EA98C0",
  rail: "#1E1928",
  railInk: "#EEE8F6",
  railInkSoft: "#B3A8C6",
  railInkFaint: "#887D9C",
  railHover: "#2A2336"
})

const graphiteLight = stylex.createTheme(colors, {
  bg: "#F4F4F3",
  surface: "#FCFCFB",
  raised: "#FFFFFF",
  ink: "#1C1C1B",
  inkSoft: "#5C5C59",
  inkFaint: "#81817D",
  line: "#E4E4E1",
  accent: "#B8740B",
  accentInk: "#FFFFFF",
  empty: "#E6E6E3",
  shadow: "0 1px 2px rgba(0, 0, 0, 0.05), 0 8px 24px rgba(0, 0, 0, 0.06)",
  sage: "#6C8F76",
  clay: "#B9694F",
  sky: "#5D7FA3",
  plum: "#8A7397",
  sand: "#B8740B",
  rose: "#B46A7D",
  rail: "#FCFCFB",
  railInk: "#1C1C1B",
  railInkSoft: "#5C5C59",
  railInkFaint: "#81817D",
  railHover: "#E6E6E3"
})

const graphiteDark = stylex.createTheme(colors, {
  bg: "#121212",
  surface: "#1A1A1A",
  raised: "#222222",
  ink: "#EDEDEC",
  inkSoft: "#A8A8A4",
  inkFaint: "#7F7F7B",
  line: "#2B2B2A",
  accent: "#F2A93B",
  accentInk: "#2A1A02",
  empty: "#262626",
  shadow: "0 1px 0 rgba(255, 255, 255, 0.03)",
  sage: "#8FB59A",
  clay: "#DE9479",
  sky: "#8AAED3",
  plum: "#B49DC2",
  sand: "#F2A93B",
  rose: "#DD98AA",
  rail: "#1A1A1A",
  railInk: "#EDEDEC",
  railInkSoft: "#A8A8A4",
  railInkFaint: "#7F7F7B",
  railHover: "#262626"
})

const bloomLight = stylex.createTheme(colors, {
  bg: "#FBF2F3",
  surface: "#FFFAFA",
  raised: "#FFFFFF",
  ink: "#2E1B20",
  inkSoft: "#74565D",
  inkFaint: "#997B82",
  line: "#F1DFE2",
  accent: "#C24D6E",
  accentInk: "#FFFFFF",
  empty: "#F2DEE2",
  shadow: "0 1px 2px rgba(90, 30, 45, 0.06), 0 8px 24px rgba(90, 30, 45, 0.07)",
  sage: "#6E9C80",
  clay: "#D27A5E",
  sky: "#6A8FC4",
  plum: "#9A6BB0",
  sand: "#CF9F4A",
  rose: "#C24D6E",
  rail: "#FFFAFA",
  railInk: "#2E1B20",
  railInkSoft: "#74565D",
  railInkFaint: "#997B82",
  railHover: "#F2DEE2"
})

const bloomDark = stylex.createTheme(colors, {
  bg: "#1C1215",
  surface: "#26191D",
  raised: "#2F1F24",
  ink: "#F8E8EC",
  inkSoft: "#C9A7B0",
  inkFaint: "#9A7A83",
  line: "#3A262C",
  accent: "#F08AA7",
  accentInk: "#33101B",
  empty: "#352328",
  shadow: "0 1px 0 rgba(255, 255, 255, 0.03)",
  sage: "#92C4A5",
  clay: "#EE9F85",
  sky: "#94B4E6",
  plum: "#C397D8",
  sand: "#E8C077",
  rose: "#F08AA7",
  rail: "#26191D",
  railInk: "#F8E8EC",
  railInkSoft: "#C9A7B0",
  railInkFaint: "#9A7A83",
  railHover: "#352328"
})

const ynabLight = stylex.createTheme(colors, {
  bg: "#F9F9F9",
  surface: "#FFFFFF",
  raised: "#FFFFFF",
  ink: "#1C1E2B",
  inkSoft: "#55576A",
  inkFaint: "#86889A",
  line: "#E4E3DE",
  accent: "#5352F5",
  accentInk: "#FFFFFF",
  empty: "#D2D1FB",
  shadow: "0 1px 2px rgba(32, 32, 86, 0.06), 0 6px 18px rgba(32, 32, 86, 0.06)",
  sage: "#5F8228",
  clay: "#D9603B",
  sky: "#5352F5",
  plum: "#202056",
  sand: "#C9A520",
  rose: "#D64F7A",
  rail: "#202056",
  railInk: "#FFFFFF",
  railInkSoft: "#C9C9E8",
  railInkFaint: "#9C9CC8",
  railHover: "#2E2E70"
})

const ynabDark = stylex.createTheme(colors, {
  bg: "#15153A",
  surface: "#202056",
  raised: "#2A2A68",
  ink: "#F4F4FB",
  inkSoft: "#B9B9DA",
  inkFaint: "#8F8FB8",
  line: "#323270",
  accent: "#8F8EFF",
  accentInk: "#15153A",
  empty: "#323270",
  shadow: "0 1px 0 rgba(255, 255, 255, 0.04)",
  sage: "#B8E266",
  clay: "#F29A7A",
  sky: "#A9A8FF",
  plum: "#D2D1FB",
  sand: "#EED757",
  rose: "#F09AB8",
  rail: "#101030",
  railInk: "#FFFFFF",
  railInkSoft: "#B9B9DA",
  railInkFaint: "#9C9CC8",
  railHover: "#25255E"
})

const soft = stylex.createTheme(shape, {
  fontBody: '"Nunito Variable", system-ui, sans-serif',
  fontDisplay: '"Nunito Variable", system-ui, sans-serif',
  displayWeight: "750",
  nameSize: "17px",
  nameWeight: "650",
  rowPadY: "14px",
  rowPadX: "16px",
  tracking: "0",
  radiusCard: "22px",
  radiusRow: "16px",
  radiusMark: "999px",
  radiusControl: "999px"
})

const crisp = stylex.createTheme(shape, {
  fontBody: '"Inter Variable", system-ui, sans-serif',
  fontDisplay: '"Inter Variable", system-ui, sans-serif',
  displayWeight: "650",
  nameSize: "15px",
  nameWeight: "500",
  rowPadY: "12px",
  rowPadX: "0px",
  tracking: "-0.011em",
  radiusCard: "0px",
  radiusRow: "0px",
  radiusMark: "5px",
  radiusControl: "6px"
})

const calm = stylex.createTheme(shape, {
  fontBody: '"Inter Variable", system-ui, sans-serif',
  fontDisplay: '"Fraunces Variable", Georgia, serif',
  displayWeight: "500",
  nameSize: "17px",
  nameWeight: "500",
  rowPadY: "18px",
  rowPadX: "20px",
  tracking: "-0.005em",
  radiusCard: "28px",
  radiusRow: "20px",
  radiusMark: "999px",
  radiusControl: "999px"
})

const colorThemes = {
  linen: { light: linenLight, dark: linenDark },
  ember: { light: emberLight, dark: emberDark },
  tide: { light: tideLight, dark: tideDark },
  moss: { light: mossLight, dark: mossDark },
  dusk: { light: duskLight, dark: duskDark },
  graphite: { light: graphiteLight, dark: graphiteDark },
  bloom: { light: bloomLight, dark: bloomDark },
  ynab: { light: ynabLight, dark: ynabDark }
} as const

const shapeThemes = { soft, crisp, calm } as const

export const appearanceThemes = (appearance: Appearance) =>
  [colorThemes[appearance.palette][appearance.mode], shapeThemes[appearance.look]] as const
