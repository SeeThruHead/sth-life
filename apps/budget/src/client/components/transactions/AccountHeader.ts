import * as stylex from "@stylexjs/stylex"
import { Option } from "effect"
import type { Html, HtmlBuilder } from "foldkit/html"
import type { MountAction } from "foldkit/mount"
import type * as Form from "@sth-life/framework/Form.ts"
import { TextField } from "@sth-life/framework/client/components/controls/TextField.ts"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors, shape } from "@sth-life/framework/client/theme/tokens.stylex.ts"
import { Popover } from "../controls/Popover.ts"
import { SmallButton } from "../controls/SmallButton.ts"
import { Icon } from "../icons/Icon.ts"

const styles = stylex.create({
  header: {
    paddingBlock: "14px",
    paddingInline: "20px",
    borderBottom: `1px solid ${colors.line}`,
    backgroundColor: colors.surface,
    fontFamily: shape.fontBody,
    color: colors.ink
  },
  top: { display: "flex", justifyContent: "space-between", alignItems: "flex-start" },
  name: {
    margin: 0,
    marginBottom: "4px",
    fontFamily: shape.fontDisplay,
    fontSize: "24px",
    fontWeight: shape.displayWeight
  },
  sums: { display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap", fontVariantNumeric: "tabular-nums" },
  sum: { display: "inline-flex", alignItems: "center", gap: "5px" },
  amount: { fontSize: "15px", fontWeight: 650 },
  working: { fontWeight: 750 },
  label: { fontSize: "12px", color: colors.inkFaint },
  op: { color: colors.inkFaint },
  cleared: { color: colors.sage },
  uncleared: { color: colors.inkFaint },
  question: { margin: 0, fontSize: "14px", color: colors.ink },
  note: { margin: 0, fontSize: "12px", color: colors.inkSoft },
  adjustment: { margin: 0, fontSize: "13px", color: colors.ink, fontWeight: 650 },
  panel: { display: "flex", flexDirection: "column", gap: "10px" },
  actions: { display: "flex", justifyContent: "flex-end", gap: "6px" },
  tools: { display: "flex", alignItems: "center", gap: "4px", flexWrap: "wrap", justifyContent: "flex-end" },
  refused: { margin: 0, paddingTop: "8px", fontSize: "13px", fontWeight: 600, color: colors.clay }
})

export type ReconcileView =
  | { readonly _tag: "Asking"; readonly cleared: string }
  | { readonly _tag: "Entering"; readonly balance: Form.Text; readonly adjustment: string | null }

export type ReconcileMessages<M> = {
  readonly yes: M
  readonly no: M
  readonly typed: (text: string) => M
  readonly left: M
  readonly finish: M
  readonly close: M
  readonly stay: M
  readonly place: MountAction<M>
}

export type ClosingView = { readonly closed: boolean; readonly refused: string | null }

export type AccountHeaderProps<M> = {
  readonly name: string
  readonly cleared: string
  readonly uncleared: string
  readonly working: string
  readonly onReconcile: M
  readonly reconcile: Option.Option<ReconcileView>
  readonly reconcileMessages: ReconcileMessages<M>
  readonly closing: Option.Option<ClosingView>
  readonly onCloseAccount: M
  readonly onReopenAccount: M
}

const asking = <M>(h: HtmlBuilder<M>, cleared: string, messages: ReconcileMessages<M>): ReadonlyArray<Html> => [
  h.p(sx(h, styles.question), [`Is your cleared balance ${cleared}?`]),
  h.p(sx(h, styles.note), ["Check it against your bank. If it matches, every cleared transaction is locked."]),
  h.div(sx(h, styles.actions), [
    SmallButton(h, { label: "No", tone: "quiet", onPress: messages.no }),
    SmallButton(h, { label: "Yes", tone: "primary", onPress: messages.yes })
  ])
]

const enteringBalance = <M>(
  h: HtmlBuilder<M>,
  view: Extract<ReconcileView, { readonly _tag: "Entering" }>,
  messages: ReconcileMessages<M>
): ReadonlyArray<Html> => [
  TextField(h, {
    label: "Current balance",
    inputLabel: "Current balance",
    field: view.balance,
    placeholder: "What your bank shows",
    onChange: messages.typed,
    onLeave: messages.left
  }),
  ...(view.adjustment === null ? [] : [h.p(sx(h, styles.adjustment), [`Adjustment: ${view.adjustment}`])]),
  h.div(sx(h, styles.actions), [
    SmallButton(h, { label: "Cancel", tone: "quiet", onPress: messages.close }),
    SmallButton(h, {
      label: view.adjustment === null ? "Finish" : "Create Adjustment & Finish",
      tone: "primary",
      onPress: messages.finish
    })
  ])
]

const reconcileButton = <M>(h: HtmlBuilder<M>, props: AccountHeaderProps<M>): Html =>
  Popover(h, {
    label: "Reconcile",
    open: Option.isSome(props.reconcile),
    align: "end",
    width: 280,
    onClose: props.reconcileMessages.close,
    stay: props.reconcileMessages.stay,
    place: props.reconcileMessages.place,
    target: SmallButton(h, { label: "Reconcile", icon: "refresh", tone: "link", onPress: props.onReconcile }),
    children: Option.match(props.reconcile, {
      onNone: () => [],
      onSome: (view) => [
        h.div(
          sx(h, styles.panel),
          view._tag === "Asking"
            ? asking(h, view.cleared, props.reconcileMessages)
            : enteringBalance(h, view, props.reconcileMessages)
        )
      ]
    })
  })

const closeButton = <M>(h: HtmlBuilder<M>, props: AccountHeaderProps<M>, view: ClosingView): Html =>
  view.closed
    ? SmallButton(h, { label: "Reopen Account", icon: "refresh", tone: "link", onPress: props.onReopenAccount })
    : SmallButton(h, { label: "Close Account", icon: "lock", tone: "link", onPress: props.onCloseAccount })

const tools = <M>(h: HtmlBuilder<M>, props: AccountHeaderProps<M>): ReadonlyArray<Html> =>
  Option.match(props.closing, {
    onNone: () => [reconcileButton(h, props)],
    onSome: (view) => [...(view.closed ? [] : [reconcileButton(h, props)]), closeButton(h, props, view)]
  })

const refusal = <M>(h: HtmlBuilder<M>, props: AccountHeaderProps<M>): ReadonlyArray<Html> =>
  Option.match(
    Option.flatMap(props.closing, (view) => Option.fromNullishOr(view.refused)),
    {
      onNone: () => [],
      onSome: (text) => [h.p([...sx(h, styles.refused), h.Role("alert")], [text])]
    }
  )

export const AccountHeader = <M>(h: HtmlBuilder<M>, props: AccountHeaderProps<M>): Html =>
  h.header(sx(h, styles.header), [
    h.div(sx(h, styles.top), [h.h1(sx(h, styles.name), [props.name]), h.div(sx(h, styles.tools), tools(h, props))]),
    h.div(sx(h, styles.sums), [
      h.span(sx(h, styles.sum), [
        h.span(sx(h, styles.cleared), [Icon(h, { name: "circleCheck", size: 15 })]),
        h.span(sx(h, styles.amount), [props.cleared]),
        h.span(sx(h, styles.label), ["Cleared"])
      ]),
      h.span(sx(h, styles.op), ["+"]),
      h.span(sx(h, styles.sum), [
        h.span(sx(h, styles.uncleared), [Icon(h, { name: "circle", size: 15 })]),
        h.span(sx(h, styles.amount), [props.uncleared]),
        h.span(sx(h, styles.label), ["Uncleared"])
      ]),
      h.span(sx(h, styles.op), ["="]),
      h.span(sx(h, styles.sum), [
        h.span(sx(h, styles.amount, styles.working), [props.working]),
        h.span(sx(h, styles.label), ["Working Balance"])
      ])
    ]),
    ...refusal(h, props)
  ])
