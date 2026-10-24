import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx, sxv } from "@sth-life/framework/client/theme/sx.ts"
import { colors } from "@sth-life/framework/client/theme/tokens.stylex.ts"

export type Chrome = { readonly top: number; readonly side: number; readonly page: readonly [number, number] }

export const chromes = {
  "duo-closed": { top: 60, side: 84, page: [382, 618] },
  "duo-open": { top: 49, side: 84, page: [867, 620] }
} as const satisfies { readonly [frame: string]: Chrome }

const styles = stylex.create({
  device: {
    display: "grid",
    height: "100%",
    gridTemplateColumns: "minmax(0, 1fr) var(--side)",
    gridTemplateRows: "var(--top) minmax(0, 1fr)",
    backgroundColor: colors.bg,
    color: colors.ink,
    fontFamily: "system-ui, -apple-system, sans-serif"
  },
  bar: {
    gridColumn: "1",
    gridRow: "1",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    paddingInline: "14px",
    borderBottomWidth: "1px",
    borderBottomStyle: "solid",
    borderBottomColor: colors.line
  },
  address: {
    flex: 1,
    maxWidth: "420px",
    height: "34px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "12px",
    backgroundColor: colors.empty,
    fontSize: "14px",
    fontWeight: 600
  },
  page: { gridColumn: "1", gridRow: "2", minHeight: 0, overflowY: "auto", position: "relative" },
  side: {
    gridColumn: "2",
    gridRow: "1 / span 2",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBlock: "18px",
    borderLeftWidth: "1px",
    borderLeftStyle: "solid",
    borderLeftColor: colors.line
  },
  status: { display: "flex", flexDirection: "column", alignItems: "center", gap: "12px" },
  island: { width: "36px", height: "122px", borderRadius: "18px", backgroundColor: "#000" },
  clock: { fontSize: "15px", fontWeight: 650 },
  small: { fontSize: "11px", fontWeight: 650, letterSpacing: "0.04em" },
  controls: { display: "flex", flexDirection: "column", alignItems: "center", gap: "18px", fontSize: "22px" },
  home: { width: "5px", height: "130px", borderRadius: "3px", backgroundColor: colors.ink, opacity: 0.8 }
})

const sideBar = <M>(h: HtmlBuilder<M>): Html =>
  h.div(
    [...sx(h, styles.side), h.AriaHidden(true)],
    [
      h.div(sx(h, styles.status), [
        h.div(sx(h, styles.island), []),
        h.span(sx(h, styles.clock), ["9:41"]),
        h.span(sx(h, styles.small), ["5G"]),
        h.span(sx(h, styles.small), ["86%"])
      ]),
      h.div(sx(h, styles.controls), [h.span([], ["‹"]), h.span([], ["›"]), h.span([], ["⇪"]), h.span([], ["⧉"])]),
      h.div(sx(h, styles.home), [])
    ]
  )

export const inBrowser = <M>(h: HtmlBuilder<M>, chrome: Chrome, page: Html): Html =>
  h.div(sxv(h, { "--top": `${chrome.top}px`, "--side": `${chrome.side}px` }, styles.device), [
    h.div([...sx(h, styles.bar), h.AriaHidden(true)], [h.div(sx(h, styles.address), ["wish-farm.sthloc.vip"])]),
    h.div(sx(h, styles.page), [page]),
    ...(chrome.side > 0 ? [sideBar(h)] : [])
  ])
