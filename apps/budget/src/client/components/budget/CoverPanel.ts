import * as stylex from "@stylexjs/stylex"
import { Option } from "effect"
import type { Html, HtmlBuilder } from "foldkit/html"
import type { MountAction } from "foldkit/mount"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors } from "@sth-life/framework/client/theme/tokens.stylex.ts"
import { Icon } from "../icons/Icon.ts"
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
  months: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "8px",
    paddingBlock: "6px",
    paddingInline: "6px",
    borderRadius: "999px",
    backgroundColor: colors.bg
  },
  monthName: { fontSize: "14px", fontWeight: 700, color: colors.ink },
  step: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: "30px",
    height: "30px",
    padding: 0,
    borderRadius: "999px",
    borderWidth: "1.5px",
    borderStyle: "solid",
    borderColor: colors.line,
    backgroundColor: { default: colors.surface, ":hover": colors.railHover, ":disabled": "transparent" },
    color: { default: colors.inkSoft, ":disabled": colors.line },
    cursor: { default: "pointer", ":disabled": "default" }
  },
  actions: { display: "flex", justifyContent: "flex-end", gap: "8px" }
})

export type CoverLine = { readonly name: string; readonly short: string }

export type CoverMonths<M> = {
  readonly name: string
  readonly earlier: Option.Option<M>
  readonly later: Option.Option<M>
}

export type CoverPanelProps<M> = {
  readonly lines: ReadonlyArray<CoverLine>
  readonly left: string
  readonly any: boolean
  readonly empty: string
  readonly months: Option.Option<CoverMonths<M>>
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
    : [h.p(sx(h, styles.empty), [props.empty])]

const step = <M>(h: HtmlBuilder<M>, label: string, icon: "chevronLeft" | "chevronRight", onPress: Option.Option<M>) =>
  h.button(
    [
      ...sx(h, styles.step),
      h.Type("button"),
      h.AriaLabel(label),
      ...Option.match(onPress, { onNone: () => [h.Disabled(true)], onSome: (message) => [h.OnClick(message)] })
    ],
    [Icon(h, { name: icon, size: 16 })]
  )

const arrowed =
  <M>(months: CoverMonths<M>) =>
  (key: string): Option.Option<M> => {
    if (key === "ArrowLeft") return months.earlier

    if (key === "ArrowRight") return months.later

    return Option.none()
  }

const monthRow = <M>(h: HtmlBuilder<M>, props: CoverPanelProps<M>): ReadonlyArray<Html> =>
  Option.match(props.months, {
    onNone: () => [],
    onSome: (months) => [
      h.div(
        [
          ...sx(h, styles.months),
          h.Role("group"),
          h.AriaLabel("Month to cover from"),
          h.OnKeyDownPreventDefault(arrowed(months))
        ],
        [
          step(h, "Earlier month", "chevronLeft", months.earlier),
          h.span([...sx(h, styles.monthName), h.AriaLive("polite")], [`From ${months.name}`]),
          step(h, "Later month", "chevronRight", months.later)
        ]
      )
    ]
  })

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
        ...monthRow(h, props),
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
