import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import type { MountAction } from "foldkit/mount"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors } from "@sth-life/framework/client/theme/tokens.stylex.ts"
import { Modal } from "../controls/Modal.ts"
import { SmallButton } from "../controls/SmallButton.ts"
import { CategoryPicker } from "../transactions/CategoryPicker.ts"
import type { PickerGroup } from "../transactions/CategoryPicker.ts"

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
  empty: { margin: 0, fontSize: "14px", color: colors.inkSoft },
  actions: { display: "flex", justifyContent: "flex-end", gap: "8px" }
})

export type CoverLine = { readonly name: string; readonly short: string }

export type CoverPanelProps<M> = {
  readonly lines: ReadonlyArray<CoverLine>
  readonly left: string
  readonly any: boolean
  readonly groups: ReadonlyArray<PickerGroup>
  readonly chosen: string
  readonly shown: string
  readonly open: boolean
  readonly query: string
  readonly giving: string
  readonly onOpen: M
  readonly onClosePicker: M
  readonly chooseFirst: (orClose: boolean) => M
  readonly onSearch: (text: string) => M
  readonly stay: M
  readonly onChoose: (value: string) => M
  readonly onCover: M
  readonly onClose: M
  readonly focus: MountAction<M>
}

const source = <M>(h: HtmlBuilder<M>, props: CoverPanelProps<M>): ReadonlyArray<Html> =>
  props.any
    ? [
        h.div(sx(h, styles.field), [
          "Cover from",
          CategoryPicker(h, {
            listId: "cover-from",
            label: "Cover from",
            shown: props.shown,
            chosen: props.chosen,
            open: props.open,
            full: false,
            inline: true,
            query: props.query,
            groups: props.groups,
            onOpen: props.onOpen,
            onClose: props.onClosePicker,
            chooseFirst: props.chooseFirst,
            onSearch: props.onSearch,
            onChoose: props.onChoose,
            stay: props.stay,
            focus: props.focus
          })
        ])
      ]
    : [h.p(sx(h, styles.empty), ["No category has money to cover with, and Ready to Assign is empty."])]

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
          ...(props.any
            ? [SmallButton(h, { label: `Cover ${props.giving}`, tone: "primary", onPress: props.onCover })]
            : [])
        ])
      ])
    ]
  })
