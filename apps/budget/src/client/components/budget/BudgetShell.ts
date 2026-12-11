import * as stylex from "@stylexjs/stylex"
import { Option } from "effect"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors, shape } from "@sth-life/framework/client/theme/tokens.stylex.ts"

const wide = "@container (min-width: 880px)"

const styles = stylex.create({
  page: {
    position: "relative",
    display: "flex",
    flexDirection: "column",
    height: "100%",
    minHeight: 0,
    backgroundColor: colors.bg,
    color: colors.ink,
    fontFamily: shape.fontBody
  },
  top: { flexShrink: 0, borderBottom: `1px solid ${colors.line}`, backgroundColor: colors.surface },
  body: { position: "relative", flex: 1, minHeight: 0, display: "flex", containerType: "inline-size" },
  main: { flex: 1, minWidth: 0, overflow: "auto", backgroundColor: colors.surface },
  side: {
    display: { default: "none", [wide]: "block" },
    position: { default: "absolute", [wide]: "static" },
    top: 0,
    right: 0,
    bottom: 0,
    zIndex: 15,
    width: "360px",
    flexShrink: 0,
    overflow: "auto",
    borderLeft: `1px solid ${colors.line}`,
    backgroundColor: colors.bg,
    boxShadow: { default: "-12px 0 32px rgba(40, 30, 20, 0.16)", [wide]: "none" }
  },
  sideOpen: { display: "block" },
  sheet: { position: "absolute", inset: 0, zIndex: 20, overflow: "auto", backgroundColor: colors.bg },
  swipeable: { touchAction: "pan-y" }
})

export type Swipe<M> = {
  readonly start: (x: number, y: number) => M
  readonly end: (x: number, y: number) => M
}

export type BudgetShellProps<M> = {
  readonly header: Html
  readonly filters: Html
  readonly bar: Html
  readonly table: Html
  readonly below: ReadonlyArray<Html>
  readonly inspector: Html
  readonly overlays: ReadonlyArray<Html>
  readonly phone: boolean
  readonly selecting: boolean
  readonly onEscape: Option.Option<M>
  readonly swipe: Option.Option<Swipe<M>>
}

const side = <M>(h: HtmlBuilder<M>, props: BudgetShellProps<M>): ReadonlyArray<Html> => {
  if (!props.phone)
    return [
      h.aside([...sx(h, styles.side, props.selecting && styles.sideOpen), h.AriaLabel("Inspector")], [props.inspector])
    ]

  if (!props.selecting) return []

  return [
    h.div([...sx(h, styles.sheet), h.Role("dialog"), h.AriaModal(true), h.AriaLabel("Inspector")], [props.inspector])
  ]
}

const escaping = <M>(h: HtmlBuilder<M>, onEscape: Option.Option<M>) =>
  Option.match(onEscape, {
    onNone: () => [],
    onSome: (message) => [
      h.OnKeyDownPreventDefault((key: string) => (key === "Escape" ? Option.some(message) : Option.none()))
    ]
  })

const swiping = <M>(h: HtmlBuilder<M>, swipe: Option.Option<Swipe<M>>) =>
  Option.match(swipe, {
    onNone: () => [],
    onSome: (messages) => [
      h.OnPointerDown((_pointer, _button, x, y) => Option.some(messages.start(x, y))),
      h.OnPointerUp((x, y) => Option.some(messages.end(x, y)))
    ]
  })

export const BudgetShell = <M>(h: HtmlBuilder<M>, props: BudgetShellProps<M>): Html =>
  h.div(
    [
      ...sx(h, styles.page, Option.isSome(props.swipe) && styles.swipeable),
      ...escaping(h, props.onEscape),
      ...swiping(h, props.swipe)
    ],
    [
      h.div(sx(h, styles.top), [props.header, props.filters]),
      h.div(sx(h, styles.body), [
        h.div(sx(h, styles.main), [props.bar, props.table, ...props.below]),
        ...side(h, props)
      ]),
      ...props.overlays
    ]
  )
