import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors, shape } from "@sth-life/framework/client/theme/tokens.stylex.ts"

export type FeedTone = "pay" | "save" | "ends" | "warning"

const styles = stylex.create({
  list: { listStyle: "none", margin: 0, padding: 0, position: "relative", containerType: "inline-size" },
  item: {
    display: "grid",
    gridTemplateColumns: {
      default: "92px 22px minmax(0, 1fr)",
      "@container (max-width: 520px)": "52px 14px minmax(0, 1fr)"
    },
    alignItems: "start",
    columnGap: { default: "12px", "@container (max-width: 520px)": "8px" },
    paddingBlock: "8px",
    scrollMarginTop: "12px"
  },
  date: {
    fontSize: { default: "13px", "@container (max-width: 520px)": "12px" },
    fontWeight: 650,
    color: colors.inkSoft,
    textAlign: "right",
    paddingTop: "14px",
    lineHeight: 1.25
  },
  rail: { position: "relative", display: "flex", justifyContent: "center", alignSelf: "stretch" },
  line: { position: "absolute", top: "-8px", bottom: "-8px", width: "2px", backgroundColor: colors.line },
  lineFromDot: { top: "20px" },
  lineToDot: { bottom: "auto", height: "28px" },
  lineAlone: { display: "none" },
  dot: {
    position: "relative",
    marginTop: "14px",
    width: "12px",
    height: "12px",
    borderRadius: "999px",
    boxShadow: `0 0 0 3px ${colors.bg}`
  },
  pay: { backgroundColor: colors.sage },
  save: { backgroundColor: colors.accent },
  ends: { backgroundColor: colors.sky },
  warning: { backgroundColor: colors.clay },
  card: {
    backgroundColor: colors.surface,
    borderRadius: shape.radiusCard,
    boxShadow: colors.shadow,
    paddingBlock: "12px",
    paddingInline: { default: "16px", "@container (max-width: 520px)": "12px" },
    display: "flex",
    flexDirection: "column",
    gap: "6px",
    minWidth: 0
  },
  head: { display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: "12px" },
  title: { fontSize: "16px", fontWeight: 700 },
  headAmount: { fontSize: "16px", fontWeight: 700, fontVariantNumeric: "tabular-nums", color: colors.sage },
  row: {
    display: "flex",
    justifyContent: "space-between",
    gap: "12px",
    fontSize: "14px",
    color: colors.inkSoft,
    fontVariantNumeric: "tabular-nums"
  },
  rowAmount: { whiteSpace: "nowrap", flexShrink: 0 },
  note: { fontSize: "14px", color: colors.inkSoft },
  shares: {
    display: "grid",
    gridTemplateColumns: {
      default: "max-content minmax(0, 1fr) max-content",
      "@container (max-width: 520px)": "max-content minmax(0, 1fr)"
    },
    columnGap: { default: "12px", "@container (max-width: 520px)": "10px" },
    rowGap: { default: "6px", "@container (max-width: 520px)": "2px" },
    marginTop: "4px",
    paddingTop: "10px",
    borderTopWidth: "1px",
    borderTopStyle: "solid",
    borderTopColor: colors.line,
    fontSize: "15px",
    alignItems: "baseline"
  },
  amount: { textAlign: "right", fontWeight: 700, fontVariantNumeric: "tabular-nums" },
  name: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  arrow: { color: colors.inkFaint, marginInlineEnd: "6px" },
  after: {
    textAlign: { default: "right", "@container (max-width: 520px)": "left" },
    gridColumn: { default: "auto", "@container (max-width: 520px)": "2" },
    marginBottom: { default: 0, "@container (max-width: 520px)": "6px" },
    color: colors.inkSoft,
    fontVariantNumeric: "tabular-nums",
    fontSize: "14px"
  },
  full: { color: colors.accent, fontWeight: 700 }
})

const toneStyle = { pay: styles.pay, save: styles.save, ends: styles.ends, warning: styles.warning }

export type FeedProps = { readonly label: string; readonly children: ReadonlyArray<Html> }

export const Feed = <M>(h: HtmlBuilder<M>, props: FeedProps): Html =>
  h.ol([...sx(h, styles.list), h.AriaLabel(props.label)], props.children)

export type FeedItemProps = {
  readonly day: string
  readonly date: string
  readonly tone: FeedTone
  readonly first: boolean
  readonly last: boolean
  readonly children: ReadonlyArray<Html>
}

export const FeedItem = <M>(h: HtmlBuilder<M>, props: FeedItemProps): Html =>
  h.li(
    [...sx(h, styles.item), h.DataAttribute("day", props.day)],
    [
      h.span(sx(h, styles.date), [props.date]),
      h.span(
        [...sx(h, styles.rail), h.AriaHidden(true)],
        [
          h.span(
            sx(
              h,
              styles.line,
              props.first && styles.lineFromDot,
              props.last && styles.lineToDot,
              props.first && props.last && styles.lineAlone
            ),
            []
          ),
          h.span(sx(h, styles.dot, toneStyle[props.tone]), [])
        ]
      ),
      h.div(sx(h, styles.card), props.children)
    ]
  )

export type FeedHeadProps = { readonly title: string; readonly amount?: string }

export const FeedHead = <M>(h: HtmlBuilder<M>, props: FeedHeadProps): Html =>
  h.div(sx(h, styles.head), [
    h.span(sx(h, styles.title), [props.title]),
    ...(props.amount === undefined ? [] : [h.span(sx(h, styles.headAmount), [props.amount])])
  ])

export const FeedLine = <M>(h: HtmlBuilder<M>, props: { readonly label: string; readonly amount: string }): Html =>
  h.div(sx(h, styles.row), [h.span([], [props.label]), h.span(sx(h, styles.rowAmount), [props.amount])])

export const FeedNote = <M>(h: HtmlBuilder<M>, props: { readonly text: string }): Html =>
  h.div(sx(h, styles.note), [props.text])

export type ShareProps = {
  readonly amount: string
  readonly name: string
  readonly after: string
  readonly full: boolean
}

export const Shares = <M>(
  h: HtmlBuilder<M>,
  props: { readonly label: string; readonly shares: ReadonlyArray<ShareProps> }
): Html =>
  h.div(
    [...sx(h, styles.shares), h.Role("group"), h.AriaLabel(props.label)],
    props.shares.flatMap((share) => [
      h.span(sx(h, styles.amount), [share.amount]),
      h.span(sx(h, styles.name), [h.span([...sx(h, styles.arrow), h.AriaHidden(true)], ["→"]), share.name]),
      h.span(sx(h, styles.after, share.full && styles.full), [share.after])
    ])
  )
