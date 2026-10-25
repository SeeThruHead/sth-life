import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors } from "@sth-life/framework/client/theme/tokens.stylex.ts"

export type EventTone = "in" | "out" | "save" | "wish" | "celebrate" | "ends" | "warning"

const styles = stylex.create({
  sheet: {
    position: "sticky",
    bottom: 0,
    zIndex: 3,
    marginInline: "-18px",
    marginTop: "12px",
    paddingInline: "18px",
    paddingBottom: "calc(14px + env(safe-area-inset-bottom))",
    paddingTop: "6px",
    maxHeight: "50vh",
    overflowY: "auto",
    backgroundColor: colors.surface,
    borderTopWidth: "1px",
    borderTopStyle: "solid",
    borderTopColor: colors.line,
    boxShadow: "0 -10px 30px rgba(0, 0, 0, 0.12)"
  },
  sheetBar: { display: "flex", justifyContent: "flex-end" },
  close: {
    appearance: "none",
    borderWidth: 0,
    backgroundColor: "transparent",
    color: colors.inkSoft,
    fontFamily: "inherit",
    fontSize: "14px",
    fontWeight: 650,
    padding: "8px 2px",
    cursor: "pointer"
  }
})

export type DaySheetProps<M> = { readonly onClose: M; readonly children: ReadonlyArray<Html> }

export const DaySheet = <M>(h: HtmlBuilder<M>, props: DaySheetProps<M>): Html =>
  h.aside(
    [...sx(h, styles.sheet), h.AriaLabel("Chosen day")],
    [
      h.div(sx(h, styles.sheetBar), [
        h.button([...sx(h, styles.close), h.Type("button"), h.OnClick(props.onClose)], ["Close"])
      ]),
      ...props.children
    ]
  )
