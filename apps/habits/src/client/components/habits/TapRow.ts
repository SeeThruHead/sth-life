import * as stylex from "@stylexjs/stylex"
import { Option } from "effect"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx, sxv } from "@sth-life/framework/client/theme/sx.ts"
import type { Look } from "@sth-life/framework/client/theme/themes.ts"
import { colors, shape } from "@sth-life/framework/client/theme/tokens.stylex.ts"

export const holdMillis = 450

const brick = `color-mix(in oklab, ${colors.clay} 75%, ${colors.ink})`

const deferredInk = { "--row-ink": colors.accentInk, "--row-soft": "rgba(255, 255, 255, 0.88)" }

const fill = stylex.keyframes({ "0%": { transform: "scaleX(0)" }, "100%": { transform: "scaleX(1)" } })

const styles = stylex.create({
  card: {
    isolation: "isolate",
    borderRadius: shape.radiusCard,
    boxShadow: colors.shadow,
    overflow: "hidden"
  },
  list: { listStyle: "none", margin: 0, padding: 0 },
  calmList: { display: "flex", flexDirection: "column", gap: "10px" },
  shell: {
    position: "relative",
    overflow: "hidden",
    cursor: "pointer",
    userSelect: "none",
    touchAction: "pan-y",
    WebkitTapHighlightColor: "transparent",
    outline: "none",
    borderRadius: shape.radiusRow,
    ":focus-visible": { outline: `2px solid ${colors.accent}`, outlineOffset: "-2px" }
  },
  flat: { borderRadius: 0 },
  under: {
    position: "absolute",
    inset: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "flex-end",
    paddingInline: shape.rowPadX,
    backgroundColor: brick,
    color: colors.accentInk,
    fontSize: "15px",
    fontWeight: 750,
    letterSpacing: "0.02em"
  },
  underLabel: { opacity: 0.6, transform: "scale(0.92)", transition: "opacity 120ms ease, transform 120ms ease" },
  armed: { opacity: 1, transform: "scale(1)" },
  face: {
    position: "relative",
    display: "flex",
    alignItems: "center",
    gap: "14px",
    paddingBlock: shape.rowPadY,
    paddingInline: shape.rowPadX,
    transform: "translateX(var(--drag))",
    transition: "transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1)",
    willChange: "transform"
  },
  dragging: { transition: "none" },
  bare: { backgroundColor: "var(--surface)" },
  divided: { boxShadow: `inset 0 1px 0 0 ${colors.line}` },
  soft: { backgroundColor: colors.surface },
  calm: { backgroundColor: "color-mix(in oklab, var(--cat) 13%, var(--surface))" },
  calmDone: { backgroundColor: "color-mix(in oklab, var(--cat) 30%, var(--surface))" },
  deferred: { backgroundColor: brick, color: colors.accentInk },
  holdFill: {
    position: "absolute",
    inset: 0,
    transformOrigin: "left center",
    transform: "scaleX(0)",
    backgroundColor: `color-mix(in oklab, ${colors.ink} 9%, transparent)`,
    pointerEvents: "none"
  },
  holding: {
    animationName: fill,
    animationDuration: `${holdMillis}ms`,
    animationTimingFunction: "linear",
    animationFillMode: "forwards"
  },
  text: { flex: 1, minWidth: 0, position: "relative" },
  name: { fontSize: shape.nameSize, fontWeight: shape.nameWeight, lineHeight: 1.25 },
  muted: { color: colors.inkSoft },
  note: { fontSize: "13px", color: `var(--row-soft, ${colors.inkSoft})`, marginTop: "2px" },
  value: {
    fontSize: "15px",
    fontWeight: 650,
    color: `var(--row-soft, ${colors.inkSoft})`,
    position: "relative",
    fontVariantNumeric: "tabular-nums"
  },
  strong: { color: `var(--row-ink, ${colors.ink})` },
  hint: { textAlign: "center", fontSize: "12px", color: colors.inkFaint, marginTop: "18px" }
})

type Children = { readonly children: ReadonlyArray<Html> }

export const TapList = <M>(h: HtmlBuilder<M>, props: Children & { readonly look: Look }): Html => {
  const list = h.ul(sx(h, styles.list, props.look === "calm" && styles.calmList), props.children)

  return props.look === "soft" ? h.div(sx(h, styles.card), [list]) : list
}

export type TapRowProps<M> = {
  readonly id: string
  readonly look: Look
  readonly hue: string
  readonly label: string
  readonly done: boolean
  readonly deferred?: boolean
  readonly drag?: number
  readonly armed?: boolean
  readonly swipeLabel?: string
  readonly first: boolean
  readonly holding: boolean
  readonly onPress: (at: number, x: number, y: number) => M
  readonly onMove: (x: number, y: number) => M
  readonly onRelease: M
  readonly onTap: M
  readonly onLeave: M
  readonly onKey: (key: string) => M
  readonly children: ReadonlyArray<Html>
}

const primary =
  <M>(onPress: (at: number, x: number, y: number) => M) =>
  (_pointer: string, button: number, x: number, y: number, at: number) =>
    button === 0 ? Option.some(onPress(at, x, y)) : Option.none()

const moving =
  <M>(onMove: (x: number, y: number) => M) =>
  (x: number, y: number) =>
    Option.some(onMove(x, y))

const underneath = <M>(h: HtmlBuilder<M>, props: TapRowProps<M>, drag: number): ReadonlyArray<Html> =>
  drag === 0
    ? []
    : [
        h.div(
          [...sx(h, styles.under), h.AriaHidden(true)],
          [h.span(sx(h, styles.underLabel, props.armed === true && styles.armed), [props.swipeLabel ?? "Defer"])]
        )
      ]

export const TapRow = <M>(h: HtmlBuilder<M>, props: TapRowProps<M>): Html => {
  const drag = props.drag ?? 0

  return h.keyed("li")(
    props.id,
    [
      ...sx(h, styles.shell, props.look === "soft" && styles.flat),
      h.Role("button"),
      h.Tabindex(0),
      h.AriaPressed(props.done ? "true" : "false"),
      h.AriaLabel(props.label),
      h.OnPointerDown(primary(props.onPress)),
      h.OnPointerMove(moving(props.onMove)),
      h.OnPointerUp(() => Option.some(props.onRelease)),
      h.OnPointerLeave(() => Option.some(props.onLeave)),
      h.OnClick(props.onTap),
      h.OnKeyDown(props.onKey)
    ],
    [
      ...underneath(h, props, drag),
      h.div(
        sxv(
          h,
          {
            "--cat": props.hue,
            "--surface": colors.surface,
            "--drag": `${drag}px`,
            ...(props.deferred === true ? deferredInk : {})
          },
          styles.face,
          props.look === "soft" && styles.soft,
          props.look !== "calm" && !props.first && styles.divided,
          props.look === "crisp" && props.first && styles.divided,
          props.look === "calm" && styles.calm,
          props.look === "calm" && props.done && styles.calmDone,
          drag !== 0 && styles.dragging,
          drag !== 0 && props.look === "crisp" && styles.bare,
          props.deferred === true && styles.deferred
        ),
        [h.div(sx(h, styles.holdFill, props.holding && styles.holding), []), ...props.children]
      )
    ]
  )
}

export const RowText = <M>(h: HtmlBuilder<M>, props: Children): Html => h.div(sx(h, styles.text), props.children)

export const RowName = <M>(h: HtmlBuilder<M>, props: { readonly text: string; readonly muted?: boolean }): Html =>
  h.div(sx(h, styles.name, props.muted === true && styles.muted), [props.text])

export const RowNote = <M>(h: HtmlBuilder<M>, props: { readonly text: string }): Html =>
  h.div(sx(h, styles.note), [props.text])

export const RowValue = <M>(h: HtmlBuilder<M>, props: { readonly text: string; readonly strong?: boolean }): Html =>
  h.div(sx(h, styles.value, props.strong === true && styles.strong), [props.text])

export const Hint = <M>(h: HtmlBuilder<M>, props: { readonly text: string }): Html =>
  h.p(sx(h, styles.hint), [props.text])
