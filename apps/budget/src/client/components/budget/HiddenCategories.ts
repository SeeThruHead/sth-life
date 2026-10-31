import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors, shape } from "@sth-life/framework/client/theme/tokens.stylex.ts"
import { Icon } from "../icons/Icon.ts"

const styles = stylex.create({
  toggle: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    width: "100%",
    height: "46px",
    paddingInline: "16px",
    borderWidth: 0,
    boxShadow: `inset 0 -1px 0 ${colors.line}`,
    backgroundColor: colors.bg,
    color: colors.inkSoft,
    fontFamily: shape.fontBody,
    fontSize: "13px",
    fontWeight: 750,
    letterSpacing: "0.04em",
    textTransform: "uppercase",
    cursor: "pointer"
  },
  list: { listStyle: "none", margin: 0, padding: 0 },
  row: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    minHeight: "46px",
    paddingInline: "16px",
    paddingInlineStart: "38px",
    boxShadow: `inset 0 -1px 0 ${colors.line}`,
    backgroundColor: colors.surface
  },
  names: { display: "flex", flexDirection: "column", gap: "2px", flex: 1, minWidth: 0 },
  name: { color: colors.ink, fontWeight: 600, fontSize: "14px" },
  group: { color: colors.inkFaint, fontSize: "12px" },
  show: {
    flexShrink: 0,
    height: "28px",
    paddingInline: "12px",
    borderRadius: shape.radiusControl,
    borderWidth: 0,
    backgroundColor: { default: colors.empty, ":hover": colors.railHover },
    color: colors.accent,
    fontFamily: shape.fontBody,
    fontSize: "13px",
    fontWeight: 650,
    cursor: "pointer"
  }
})

export type HiddenCategory = { readonly id: string; readonly name: string; readonly group: string }

export type HiddenCategoriesProps<M> = {
  readonly open: boolean
  readonly categories: ReadonlyArray<HiddenCategory>
  readonly onToggle: M
  readonly onShow: (id: string) => M
}

const row = <M>(h: HtmlBuilder<M>, category: HiddenCategory, onShow: (id: string) => M): Html =>
  h.li(sx(h, styles.row), [
    h.div(sx(h, styles.names), [
      h.span(sx(h, styles.name), [category.name]),
      h.span(sx(h, styles.group), [category.group])
    ]),
    h.button(
      [...sx(h, styles.show), h.Type("button"), h.AriaLabel(`Show ${category.name}`), h.OnClick(onShow(category.id))],
      ["Show"]
    )
  ])

export const HiddenCategories = <M>(h: HtmlBuilder<M>, props: HiddenCategoriesProps<M>): ReadonlyArray<Html> =>
  props.categories.length === 0
    ? []
    : [
        h.section(
          [h.AriaLabel("Hidden categories")],
          [
            h.button(
              [...sx(h, styles.toggle), h.Type("button"), h.AriaExpanded(props.open), h.OnClick(props.onToggle)],
              [
                Icon(h, { name: props.open ? "chevronDown" : "chevronRight", size: 16 }),
                `Hidden categories (${String(props.categories.length)})`
              ]
            ),
            ...(props.open
              ? [
                  h.ul(
                    sx(h, styles.list),
                    props.categories.map((category) => row(h, category, props.onShow))
                  )
                ]
              : [])
          ]
        )
      ]
