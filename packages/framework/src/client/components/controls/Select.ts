import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors, shape } from "@sth-life/framework/client/theme/tokens.stylex.ts"

const chevron =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23857c70' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'><path d='m6 9 6 6 6-6'/></svg>\")"

export const selectLook = stylex.create({
  chevron: {
    appearance: "none",
    backgroundImage: chevron,
    backgroundRepeat: "no-repeat",
    backgroundPosition: "right 12px center",
    backgroundSize: "12px",
    paddingInlineEnd: "34px"
  }
})

const styles = stylex.create({
  select: {
    width: "100%",
    height: "34px",
    paddingInline: "10px",
    boxSizing: "border-box",
    borderRadius: "10px",
    borderWidth: "1.5px",
    borderStyle: "solid",
    borderColor: colors.line,
    backgroundColor: colors.raised,
    color: colors.ink,
    fontFamily: shape.fontBody,
    fontSize: "14px",
    ":focus-visible": { outline: `2px solid ${colors.accent}`, outlineOffset: "1px" }
  }
})

export type SelectOption<A> = { readonly value: A; readonly label: string }

export type SelectProps<M, A> = {
  readonly label: string
  readonly options: ReadonlyArray<SelectOption<A>>
  readonly selected: A
  readonly onChoose: (value: A) => M
}

const chosen =
  <M, A>(props: SelectProps<M, A>) =>
  (text: string): M =>
    props.onChoose(
      props.options
        .flatMap((option, index) => (String(index) === text ? [option.value] : []))
        .reduce((_, value) => value, props.selected)
    )

export const Select = <M, A>(h: HtmlBuilder<M>, props: SelectProps<M, A>): Html =>
  h.select(
    [...sx(h, styles.select, selectLook.chevron), h.AriaLabel(props.label), h.OnChange(chosen(props))],
    props.options.map((option, index) =>
      h.option([h.Value(String(index)), h.Selected(option.value === props.selected)], [option.label])
    )
  )
