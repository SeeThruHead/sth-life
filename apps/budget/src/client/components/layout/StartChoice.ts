import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors } from "@sth-life/framework/client/theme/tokens.stylex.ts"

const styles = stylex.create({
  choices: { display: "flex", flexDirection: "column", gap: "24px" },
  choice: { display: "flex", flexDirection: "column", gap: "12px" },
  between: { paddingTop: "24px", borderTopWidth: "1px", borderTopStyle: "solid", borderTopColor: colors.line },
  title: { margin: 0, fontSize: "16px", fontWeight: 700, color: colors.ink },
  hint: { margin: 0, fontSize: "14px", lineHeight: 1.45, color: colors.inkSoft }
})

export type StartChoicesProps = { readonly children: ReadonlyArray<Html> }

export const StartChoices = <M>(h: HtmlBuilder<M>, props: StartChoicesProps): Html =>
  h.div(sx(h, styles.choices), props.children)

export type StartChoiceProps = {
  readonly title: string
  readonly hint: string
  readonly after?: boolean
  readonly children: ReadonlyArray<Html>
}

export const StartChoice = <M>(h: HtmlBuilder<M>, props: StartChoiceProps): Html =>
  h.section(
    [...sx(h, styles.choice, props.after === true && styles.between), h.AriaLabel(props.title)],
    [h.h2(sx(h, styles.title), [props.title]), h.p(sx(h, styles.hint), [props.hint]), ...props.children]
  )
