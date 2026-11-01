import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "@sth-life/framework/client/theme/sx.ts"

const outlines = {
  check: ["M5 12l5 5l10 -10"],
  alertTriangle: [
    "M12 9v4",
    "M10.363 3.591l-8.106 13.534a1.914 1.914 0 0 0 1.636 2.871h16.214a1.914 1.914 0 0 0 1.636 -2.87l-8.106 -13.536a1.914 1.914 0 0 0 -3.274 0",
    "M12 16h.01"
  ],
  exclamationCircle: ["M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0", "M12 9v4", "M12 16v.01"],
  chevronLeft: ["M15 6l-6 6l6 6"],
  chevronRight: ["M9 6l6 6l-6 6"],
  chevronDown: ["M6 9l6 6l6 -6"],
  targetArrow: [
    "M11 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0",
    "M12 7a5 5 0 1 0 5 5",
    "M13 3.055a9 9 0 1 0 7.941 7.945",
    "M15 6v3h3l3 -3h-3v-3l-3 3",
    "M15 9l-3 3"
  ],
  bolt: ["M13 3l0 7l6 0l-8 11l0 -7l-6 0l8 -11"],
  notes: [
    "M5 5a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v14a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2l0 -14",
    "M9 7l6 0",
    "M9 11l6 0",
    "M9 15l4 0"
  ],
  x: ["M18 6l-12 12", "M6 6l12 12"],
  settings: [
    "M10.325 4.317c.426 -1.756 2.924 -1.756 3.35 0a1.724 1.724 0 0 0 2.573 1.066c1.543 -.94 3.31 .826 2.37 2.37a1.724 1.724 0 0 0 1.065 2.572c1.756 .426 1.756 2.924 0 3.35a1.724 1.724 0 0 0 -1.066 2.573c.94 1.543 -.826 3.31 -2.37 2.37a1.724 1.724 0 0 0 -2.572 1.065c-.426 1.756 -2.924 1.756 -3.35 0a1.724 1.724 0 0 0 -2.573 -1.066c-1.543 .94 -3.31 -.826 -2.37 -2.37a1.724 1.724 0 0 0 -1.065 -2.572c-1.756 -.426 -1.756 -2.924 0 -3.35a1.724 1.724 0 0 0 1.066 -2.573c-.94 -1.543 .826 -3.31 2.37 -2.37c1 .608 2.296 .07 2.572 -1.065",
    "M9 12a3 3 0 1 0 6 0a3 3 0 0 0 -6 0"
  ],
  search: ["M3 10a7 7 0 1 0 14 0a7 7 0 1 0 -14 0", "M21 21l-6 -6"],
  split: [
    "M21 17h-5.397a5 5 0 0 1 -4.096 -2.133l-.514 -.734a5 5 0 0 0 -4.096 -2.133h-3.897",
    "M21 7h-5.395a5 5 0 0 0 -4.098 2.135l-.51 .73a5 5 0 0 1 -4.097 2.135h-3.9",
    "M18 10l3 -3l-3 -3",
    "M18 20l3 -3l-3 -3"
  ],
  transfer: ["M21 17l-18 0", "M6 10l-3 -3l3 -3", "M3 7l18 0", "M18 20l3 -3l-3 -3"],
  minus: ["M5 12l14 0"],
  plus: ["M12 5l0 14", "M5 12l14 0"],
  pin: ["M15 4.5l-4 4l-4 1.5l-1.5 1.5l7 7l1.5 -1.5l1.5 -4l4 -4", "M9 15l-4.5 4.5", "M14.5 4l5.5 5.5"],
  layoutGrid: [
    "M4 5a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v4a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -4",
    "M14 5a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v4a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -4",
    "M4 15a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v4a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -4",
    "M14 15a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v4a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -4"
  ],
  chartLine: ["M4 19l16 0", "M4 15l4 -6l4 2l4 -5l4 4"],
  list: ["M9 6l11 0", "M9 12l11 0", "M9 18l11 0", "M5 6l0 .01", "M5 12l0 .01", "M5 18l0 .01"],
  buildingBank: [
    "M3 21l18 0",
    "M3 10l18 0",
    "M5 6l7 -3l7 3",
    "M4 10l0 11",
    "M20 10l0 11",
    "M8 14l0 3",
    "M12 14l0 3",
    "M16 14l0 3"
  ],
  circleCheck: ["M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0", "M9 12l2 2l4 -4"],
  circle: ["M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0"],
  refresh: ["M20 11a8.1 8.1 0 0 0 -15.5 -2m-.5 -4v4h4", "M4 13a8.1 8.1 0 0 0 15.5 2m.5 4v-4h-4"],
  gripVertical: [
    "M8 5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0",
    "M8 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0",
    "M8 19a1 1 0 1 0 2 0a1 1 0 1 0 -2 0",
    "M14 5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0",
    "M14 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0",
    "M14 19a1 1 0 1 0 2 0a1 1 0 1 0 -2 0"
  ],
  arrowBackUp: ["M9 14l-4 -4l4 -4", "M5 10h11a4 4 0 1 1 0 8h-1"],
  arrowForwardUp: ["M15 14l4 -4l-4 -4", "M19 10h-11a4 4 0 1 0 0 8h1"],
  cornerDownLeft: ["M18 6v6a3 3 0 0 1 -3 3h-10l4 -4m0 8l-4 -4"],
  eyeOff: [
    "M10.585 10.587a2 2 0 0 0 2.829 2.828",
    "M16.681 16.673a8.717 8.717 0 0 1 -4.681 1.327c-3.6 0 -6.6 -2 -9 -6c1.272 -2.12 2.712 -3.678 4.32 -4.674m2.86 -1.146a9.055 9.055 0 0 1 1.82 -.18c3.6 0 6.6 2 9 6c-.666 1.11 -1.379 2.067 -2.138 2.87",
    "M3 3l18 18"
  ],
  lock: [
    "M5 13a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v6a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2v-6",
    "M11 16a1 1 0 1 0 2 0a1 1 0 0 0 -2 0",
    "M8 11v-4a4 4 0 1 1 8 0v4"
  ],
  trash: [
    "M4 7l16 0",
    "M10 11l0 6",
    "M14 11l0 6",
    "M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2 -2l1 -12",
    "M9 7v-3a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v3"
  ],
  dots: [
    "M4 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0",
    "M11 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0",
    "M18 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0"
  ],
  calendar: [
    "M4 7a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-12",
    "M16 3v4",
    "M8 3v4",
    "M4 11h16",
    "M11 15h1",
    "M12 15v3"
  ]
} as const

const filled = {
  flag: [
    "M4 5a1 1 0 0 1 .3 -.714a6 6 0 0 1 8.213 -.176l.351 .328a4 4 0 0 0 5.272 0l.249 -.227c.61 -.483 1.527 -.097 1.61 .676l.005 .113v9a1 1 0 0 1 -.3 .714a6 6 0 0 1 -8.213 .176l-.351 -.328a4 4 0 0 0 -5.136 -.114v6.552a1 1 0 0 1 -1.993 .117l-.007 -.117v-16z"
  ]
} as const

export type IconName = keyof typeof outlines | keyof typeof filled

export const iconNames: ReadonlyArray<IconName> = [...Object.keys(outlines), ...Object.keys(filled)].filter(
  (name): name is IconName => name in outlines || name in filled
)

const styles = stylex.create({
  icon: { flexShrink: 0, display: "block" },
  outline: { fill: "none", stroke: "currentColor" },
  solid: { fill: "currentColor", stroke: "none" }
})

const isFilled = (name: IconName): name is keyof typeof filled => name in filled

const pathsOf = (name: IconName): ReadonlyArray<string> => (isFilled(name) ? filled[name] : outlines[name])

export type IconProps = { readonly name: IconName; readonly size?: number; readonly stroke?: number }

export const Icon = <M>(h: HtmlBuilder<M>, props: IconProps): Html =>
  h.svg(
    [
      ...sx(h, styles.icon, isFilled(props.name) ? styles.solid : styles.outline),
      h.ViewBox("0 0 24 24"),
      h.Width(String(props.size ?? 16)),
      h.Height(String(props.size ?? 16)),
      h.StrokeWidth(String(props.stroke ?? 2)),
      h.StrokeLinecap("round"),
      h.StrokeLinejoin("round"),
      h.AriaHidden(true)
    ],
    pathsOf(props.name).map((path) => h.path([h.D(path)]))
  )
