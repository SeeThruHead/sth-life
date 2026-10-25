import * as stylex from "@stylexjs/stylex"
import { Option } from "effect"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx, sxv } from "@sth-life/framework/client/theme/sx.ts"
import { colors, shape } from "@sth-life/framework/client/theme/tokens.stylex.ts"
import { SmallButton } from "../controls/SmallButton.ts"

const palette = ["#6f9a6b", "#c46a4f", "#d9a441", "#5b86b5", "#9a6fb0", "#4fa3a0", "#b5735b", "#8a8f5a"]

const styles = stylex.create({
  report: {
    display: "flex",
    flexDirection: "column",
    gap: "16px",
    padding: "16px",
    fontFamily: shape.fontBody,
    color: colors.ink
  },
  top: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px 24px" },
  title: { margin: 0, fontSize: "18px", fontWeight: 750 },
  stat: { display: "flex", flexDirection: "column", fontVariantNumeric: "tabular-nums" },
  label: {
    fontSize: "11px",
    fontWeight: 700,
    letterSpacing: "0.04em",
    textTransform: "uppercase",
    color: colors.inkFaint
  },
  value: { fontSize: "16px", fontWeight: 700 },
  views: { marginLeft: "auto", display: "flex", gap: "6px" },
  body: { display: "flex", flexWrap: "wrap", gap: "24px", alignItems: "flex-start" },
  donut: { width: "220px", height: "220px", flexShrink: 0 },
  slice: { cursor: "pointer" },
  list: { flex: 1, minWidth: "240px", maxWidth: "520px", display: "flex", flexDirection: "column", gap: "2px" },
  row: {
    display: "grid",
    width: "100%",
    boxSizing: "border-box",
    gridTemplateColumns: "12px minmax(0, 1fr) 110px 44px",
    alignItems: "center",
    gap: "10px",
    paddingBlock: "6px",
    paddingInline: "8px",
    borderWidth: 0,
    borderRadius: "8px",
    backgroundColor: { default: "transparent", ":hover": colors.railHover },
    color: "inherit",
    font: "inherit",
    fontSize: "14px",
    textAlign: "left",
    fontVariantNumeric: "tabular-nums"
  },
  clickable: { cursor: "pointer" },
  still: { cursor: "default" },
  swatch: { width: "12px", height: "12px", borderRadius: "3px", backgroundColor: "var(--swatch)" },
  name: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  amount: { textAlign: "right" },
  percent: { textAlign: "right", color: colors.inkFaint, fontSize: "12px" },
  bars: { flex: 1, minWidth: "240px", display: "flex", flexDirection: "column", gap: "8px" },
  bar: { height: "10px", borderRadius: "5px", backgroundColor: "var(--swatch)", width: "var(--width)" }
})

export type SpendingSlice<M> = {
  readonly key: string
  readonly name: string
  readonly amount: string
  readonly percent: string
  readonly width: string
  readonly path: string
  readonly onPress: Option.Option<M>
}

export type SpendingView = "donut" | "bars"

export type SpendingProps<M> = {
  readonly title: string
  readonly total: string
  readonly perMonth: string
  readonly view: SpendingView
  readonly slices: ReadonlyArray<SpendingSlice<M>>
  readonly back: Option.Option<M>
  readonly show: (view: SpendingView) => M
}

const colourOf = (index: number): string => palette.slice(index % palette.length, (index % palette.length) + 1).join("")

const listRow = <M>(h: HtmlBuilder<M>, slice: SpendingSlice<M>, index: number): Html =>
  h.button(
    [
      ...sxv(
        h,
        { "--swatch": colourOf(index) },
        styles.row,
        Option.isSome(slice.onPress) ? styles.clickable : styles.still
      ),
      h.Type("button"),
      ...Option.match(slice.onPress, {
        onNone: () => [h.AriaDisabled(true)],
        onSome: (message) => [h.OnClick(message)]
      })
    ],
    [
      h.span(sx(h, styles.swatch), []),
      h.span(sx(h, styles.name), [slice.name]),
      h.span(sx(h, styles.amount), [slice.amount]),
      h.span(sx(h, styles.percent), [slice.percent])
    ]
  )

const donut = <M>(h: HtmlBuilder<M>, props: SpendingProps<M>): Html =>
  h.svg(
    [
      ...sx(h, styles.donut),
      h.ViewBox("0 0 220 220"),
      h.Role("img"),
      h.AriaLabel(`${props.title}: ${props.total} spent`)
    ],
    props.slices.map((slice, index) =>
      h.path(
        [
          ...sx(h, styles.slice),
          h.D(slice.path),
          h.Fill(colourOf(index)),
          ...Option.match(slice.onPress, { onNone: () => [], onSome: (message) => [h.OnClick(message)] })
        ],
        []
      )
    )
  )

const bars = <M>(h: HtmlBuilder<M>, props: SpendingProps<M>): Html =>
  h.div(
    [...sx(h, styles.bars), h.Role("img"), h.AriaLabel(`${props.title}: ${props.total} spent`)],
    props.slices.map((slice, index) =>
      h.div(sxv(h, { "--swatch": colourOf(index), "--width": slice.width }, styles.bar), [])
    )
  )

export const SpendingReport = <M>(h: HtmlBuilder<M>, props: SpendingProps<M>): Html =>
  h.section(
    [...sx(h, styles.report), h.AriaLabel("Spending by category")],
    [
      h.div(sx(h, styles.top), [
        ...Option.match(props.back, {
          onNone: () => [],
          onSome: (message) => [
            SmallButton(h, { label: "All groups", icon: "chevronLeft", tone: "link", onPress: message })
          ]
        }),
        h.h2(sx(h, styles.title), [props.title]),
        h.div(sx(h, styles.stat), [
          h.span(sx(h, styles.label), ["Total spent"]),
          h.span(sx(h, styles.value), [props.total])
        ]),
        h.div(sx(h, styles.stat), [
          h.span(sx(h, styles.label), ["Per month"]),
          h.span(sx(h, styles.value), [props.perMonth])
        ]),
        h.div(
          [...sx(h, styles.views), h.Role("group"), h.AriaLabel("Chart")],
          [
            SmallButton(h, {
              label: "Donut",
              tone: props.view === "donut" ? "primary" : "quiet",
              onPress: props.show("donut")
            }),
            SmallButton(h, {
              label: "Bars",
              tone: props.view === "bars" ? "primary" : "quiet",
              onPress: props.show("bars")
            })
          ]
        )
      ]),
      h.div(sx(h, styles.body), [
        props.view === "donut" ? donut(h, props) : bars(h, props),
        h.div(
          [...sx(h, styles.list), h.Role("list")],
          props.slices.map((slice, index) => h.div([h.Role("listitem")], [listRow(h, slice, index)]))
        )
      ])
    ]
  )
