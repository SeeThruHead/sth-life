import * as stylex from "@stylexjs/stylex"
import { Option } from "effect"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors, shape } from "@sth-life/framework/client/theme/tokens.stylex.ts"

const styles = stylex.create({
  swipe: {
    touchAction: "pan-y",
    minHeight: "100%",
    userSelect: "none",
    WebkitUserSelect: "none",
    WebkitTouchCallout: "none"
  },
  bar: { display: "flex", alignItems: "center", gap: "8px", marginBottom: "12px" },
  spacer: { flexGrow: 1 },
  step: {
    appearance: "none",
    borderWidth: 0,
    borderRadius: shape.radiusControl,
    backgroundColor: colors.empty,
    color: colors.ink,
    fontFamily: "inherit",
    fontSize: "18px",
    fontWeight: 700,
    lineHeight: 1,
    width: "40px",
    height: "36px",
    cursor: "pointer"
  },
  off: { opacity: 0, pointerEvents: "none" },
  today: {
    appearance: "none",
    borderWidth: 0,
    borderRadius: "999px",
    backgroundColor: colors.accent,
    color: colors.accentInk,
    fontFamily: "inherit",
    fontSize: "14px",
    fontWeight: 700,
    paddingBlock: "8px",
    paddingInline: "16px",
    cursor: "pointer"
  },
  past: { fontSize: "14px", fontWeight: 600, color: colors.clay }
})

export type DaySwipeProps<M> = {
  readonly onStart: (x: number, y: number) => M
  readonly onEnd: (x: number, y: number) => M
  readonly children: ReadonlyArray<Html>
}

export const DaySwipe = <M>(h: HtmlBuilder<M>, props: DaySwipeProps<M>): Html =>
  h.div(
    [
      ...sx(h, styles.swipe),
      h.OnPointerDown((_pointer, _button, x, y) => Option.some(props.onStart(x, y))),
      h.OnPointerUp((x, y) => Option.some(props.onEnd(x, y)))
    ],
    props.children
  )

export type DayNavProps<M> = {
  readonly isToday: boolean
  readonly canGoBack: boolean
  readonly onEarlier: M
  readonly onLater: M
  readonly onToday: M
}

const step = <M>(h: HtmlBuilder<M>, label: string, text: string, shown: boolean, onPress: M): Html =>
  h.button(
    [
      ...sx(h, styles.step, !shown && styles.off),
      h.Type("button"),
      h.AriaLabel(label),
      ...(shown ? [h.OnClick(onPress)] : [h.Disabled(true)])
    ],
    [text]
  )

export const DayNav = <M>(h: HtmlBuilder<M>, props: DayNavProps<M>): Html =>
  h.nav(
    [...sx(h, styles.bar), h.AriaLabel("Day")],
    [
      step(h, "Day before", "‹", props.canGoBack, props.onEarlier),
      h.div(sx(h, styles.spacer), props.isToday ? [] : [h.span(sx(h, styles.past), ["Editing a past day"])]),
      ...(props.isToday
        ? []
        : [h.button([...sx(h, styles.today), h.Type("button"), h.OnClick(props.onToday)], ["Today"])]),
      step(h, "Day after", "›", !props.isToday, props.onLater)
    ]
  )
