import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import type { MountAction } from "foldkit/mount"
import { selectLook } from "@sth-life/framework/client/components/controls/Select.ts"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors } from "@sth-life/framework/client/theme/tokens.stylex.ts"
import { Modal } from "../controls/Modal.ts"
import { SmallButton } from "../controls/SmallButton.ts"

const styles = stylex.create({
  body: { display: "flex", flexDirection: "column", gap: "14px" },
  list: { listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column" },
  line: {
    display: "flex",
    justifyContent: "space-between",
    gap: "12px",
    paddingBlock: "8px",
    boxShadow: `inset 0 -1px 0 ${colors.line}`,
    fontSize: "14px"
  },
  name: { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  short: { color: colors.clay, fontWeight: 650, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" },
  left: { display: "flex", justifyContent: "space-between", fontSize: "15px", fontWeight: 700 },
  field: { display: "flex", flexDirection: "column", gap: "6px", fontSize: "13px", color: colors.inkSoft },
  select: {
    width: "100%",
    height: "36px",
    paddingInline: "10px",
    boxSizing: "border-box",
    borderRadius: "8px",
    borderWidth: "1.5px",
    borderStyle: "solid",
    borderColor: colors.line,
    backgroundColor: colors.raised,
    color: colors.ink,
    fontSize: "14px"
  },
  empty: { margin: 0, fontSize: "14px", color: colors.inkSoft },
  actions: { display: "flex", justifyContent: "flex-end", gap: "8px" }
})

export type CoverLine = { readonly name: string; readonly short: string }

export type CoverSource = { readonly value: string; readonly label: string }

export type CoverPanelProps<M> = {
  readonly lines: ReadonlyArray<CoverLine>
  readonly left: string
  readonly sources: ReadonlyArray<CoverSource>
  readonly chosen: string
  readonly giving: string
  readonly onChoose: (value: string) => M
  readonly onCover: M
  readonly onClose: M
  readonly focus: MountAction<M>
}

const source = <M>(h: HtmlBuilder<M>, props: CoverPanelProps<M>): ReadonlyArray<Html> =>
  props.sources.length === 0
    ? [h.p(sx(h, styles.empty), ["No category has money to cover with, and Ready to Assign is empty."])]
    : [
        h.label(sx(h, styles.field), [
          "Cover from",
          h.select(
            [...sx(h, styles.select, selectLook.chevron), h.AriaLabel("Cover from"), h.OnChange(props.onChoose)],
            props.sources.map((choice) =>
              h.option([h.Value(choice.value), h.Selected(choice.value === props.chosen)], [choice.label])
            )
          )
        ])
      ]

export const CoverPanel = <M>(h: HtmlBuilder<M>, props: CoverPanelProps<M>): Html =>
  Modal(h, {
    title: "Cover overspending",
    onClose: props.onClose,
    focus: props.focus,
    children: [
      h.div(sx(h, styles.body), [
        h.ul(
          [...sx(h, styles.list), h.AriaLabel("Overspent categories")],
          props.lines.map((line) =>
            h.li(sx(h, styles.line), [
              h.span(sx(h, styles.name), [line.name]),
              h.span(sx(h, styles.short), [line.short])
            ])
          )
        ),
        h.p([...sx(h, styles.left), h.Role("status")], [h.span([], ["Left to cover"]), h.span([], [props.left])]),
        ...source(h, props),
        h.div(sx(h, styles.actions), [
          SmallButton(h, { label: "Done", tone: "quiet", onPress: props.onClose }),
          ...(props.sources.length === 0
            ? []
            : [SmallButton(h, { label: `Cover ${props.giving}`, tone: "primary", onPress: props.onCover })])
        ])
      ])
    ]
  })
