import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors } from "@sth-life/framework/client/theme/tokens.stylex.ts"

const styles = stylex.create({
  row: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "12px",
    paddingBlock: "13px",
    paddingInline: "16px"
  },
  stacked: { flexDirection: "column", alignItems: "stretch" },
  divided: { borderTopWidth: "1px", borderTopStyle: "solid", borderTopColor: colors.line },
  text: { flex: 1, minWidth: 0 },
  label: { fontSize: "16px", fontWeight: 600 },
  hint: { fontSize: "13px", color: colors.inkSoft, marginTop: "2px" },
  value: { fontSize: "15px", color: colors.inkSoft, fontWeight: 600 }
})

type Children = { readonly children: ReadonlyArray<Html> }

export const SettingRow = <M>(
  h: HtmlBuilder<M>,
  props: Children & { readonly first?: boolean; readonly stacked?: boolean }
): Html =>
  h.div(
    sx(h, styles.row, props.first !== true && styles.divided, props.stacked === true && styles.stacked),
    props.children
  )

export const SettingText = <M>(h: HtmlBuilder<M>, props: { readonly label: string; readonly hint?: string }): Html =>
  h.div(sx(h, styles.text), [
    h.div(sx(h, styles.label), [props.label]),
    ...(props.hint === undefined ? [] : [h.div(sx(h, styles.hint), [props.hint])])
  ])

export const SettingValue = <M>(h: HtmlBuilder<M>, props: { readonly text: string }): Html =>
  h.span(sx(h, styles.value), [props.text])
