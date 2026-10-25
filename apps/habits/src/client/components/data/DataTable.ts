import { Array } from "effect"
import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx, sxv } from "@sth-life/framework/client/theme/sx.ts"
import { colors } from "@sth-life/framework/client/theme/tokens.stylex.ts"

const styles = stylex.create({
  scroll: { overflowX: "auto" },
  table: { width: "100%", borderCollapse: "collapse", fontSize: "14px" },
  th: {
    textAlign: "left",
    fontSize: "12px",
    fontWeight: 700,
    textTransform: "uppercase",
    letterSpacing: "0.06em",
    color: colors.inkSoft,
    paddingBlock: "12px",
    paddingInline: "16px",
    borderBottomWidth: "1px",
    borderBottomStyle: "solid",
    borderBottomColor: colors.line
  },
  td: {
    paddingBlock: "12px",
    paddingInline: "16px",
    borderBottomWidth: "1px",
    borderBottomStyle: "solid",
    borderBottomColor: colors.line,
    verticalAlign: "middle"
  },
  share: { width: "50%", minWidth: "96px", maxWidth: 0 },
  clip: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  tight: { whiteSpace: "nowrap" },
  tr: { cursor: "pointer", ":hover": { backgroundColor: colors.raised } },
  on: { backgroundColor: "color-mix(in oklab, var(--accent) 10%, var(--surface))" }
})

export type DataRow<M> = {
  readonly key: string
  readonly cells: ReadonlyArray<Html | string>
  readonly selected: boolean
  readonly onSelect: M
}

export type DataColumn = { readonly name: string; readonly clipped: boolean }

export const clipped = (name: string): DataColumn => ({ name, clipped: true })

export const fitted = (name: string): DataColumn => ({ name, clipped: false })

export type DataTableProps<M> = {
  readonly columns: ReadonlyArray<DataColumn>
  readonly rows: ReadonlyArray<DataRow<M>>
}

export const DataTable = <M>(h: HtmlBuilder<M>, props: DataTableProps<M>): Html =>
  h.div(sx(h, styles.scroll), [
    h.table(sx(h, styles.table), [
      h.thead(
        [],
        [
          h.tr(
            [],
            props.columns.map((column) => h.th(sx(h, styles.th, styles.tight), [column.name]))
          )
        ]
      ),
      h.tbody(
        [],
        props.rows.map((row) =>
          h.keyed("tr")(
            row.key,
            [
              ...sxv(
                h,
                { "--accent": colors.accent, "--surface": colors.surface },
                styles.tr,
                row.selected && styles.on
              ),
              h.AriaSelected(row.selected),
              h.OnClick(row.onSelect)
            ],
            Array.zipWith(props.columns, row.cells, (column, cell) =>
              column.clipped
                ? h.td(sx(h, styles.td, styles.share), [h.div(sx(h, styles.clip), [cell])])
                : h.td(sx(h, styles.td, styles.tight), [cell])
            )
          )
        )
      )
    ])
  ])
