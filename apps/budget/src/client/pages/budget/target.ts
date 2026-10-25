import { Option, Schema } from "effect"
import { defineMessageUnion } from "foldkit/message"
import * as Form from "@sth-life/framework/Form.ts"
import {
  CustomBehavior,
  DueDay,
  NextPeriod,
  TargetAmountInput,
  TargetDateInput,
  Weekday
} from "../../../domains/configuration/Category.ts"
import type { Target } from "../../../domains/configuration/Category.ts"
import { moneyText } from "../../../kernel/MoneyInput.ts"

export const TargetKind = Schema.Literals(["Weekly", "Monthly", "Yearly", "Custom"])
export type TargetKind = typeof TargetKind.Type

export const TargetDraft = Schema.Struct({
  kind: TargetKind,
  amount: Form.Text,
  weekday: Weekday,
  dueDay: DueDay,
  date: Form.Text,
  next: NextPeriod,
  behavior: CustomBehavior,
  existing: Schema.Boolean
})
export type TargetDraft = typeof TargetDraft.Type

const amountForm = Form.make({ amount: TargetAmountInput })

const datedForm = Form.make({ amount: TargetAmountInput, date: TargetDateInput })

const blank: TargetDraft = {
  kind: "Monthly",
  amount: Form.filled("0.00"),
  weekday: 6,
  dueDay: 0,
  date: Form.blank,
  next: "set_aside",
  behavior: "set_aside",
  existing: false
}

const fromTarget = (target: Target): TargetDraft => {
  const base = { ...blank, kind: target._tag, amount: Form.filled(moneyText(target.amount)), existing: true }
  switch (target._tag) {
    case "Weekly":
      return { ...base, weekday: target.weekday, next: target.next }
    case "Monthly":
      return { ...base, dueDay: target.dueDay, next: target.next }
    case "Yearly":
      return { ...base, date: Form.filled(target.date), next: target.next }
    case "Custom":
      return { ...base, behavior: target.behavior }
  }
}

export const draftOf = (target: Target | null): TargetDraft => (target === null ? blank : fromTarget(target))

export const TargetMessage = defineMessageUnion({
  ChoseKind: { kind: TargetKind },
  TypedAmount: { text: Schema.String },
  LeftAmount: {},
  ChoseWeekday: { weekday: Weekday },
  ChoseDueDay: { dueDay: DueDay },
  TypedDate: { text: Schema.String },
  ChoseNext: { next: NextPeriod },
  ChoseBehavior: { behavior: CustomBehavior }
})
export type TargetMessage = typeof TargetMessage.Type

export const edited = (draft: TargetDraft, message: TargetMessage): TargetDraft =>
  TargetMessage.match(message, {
    ChoseKind: ({ kind }) => ({ ...draft, kind }),
    TypedAmount: ({ text }) => amountForm.edit(draft, "amount", text),
    LeftAmount: () => amountForm.leave(draft, "amount"),
    ChoseWeekday: ({ weekday }) => ({ ...draft, weekday }),
    ChoseDueDay: ({ dueDay }) => ({ ...draft, dueDay }),
    TypedDate: ({ text }) => datedForm.edit(draft, "date", text),
    ChoseNext: ({ next }) => ({ ...draft, next }),
    ChoseBehavior: ({ behavior }) => ({ ...draft, behavior })
  })

const undated = (draft: TargetDraft): { readonly draft: TargetDraft; readonly target: Option.Option<Target> } => {
  const checked = amountForm.submit(draft)

  return {
    draft: checked.draft,
    target: Option.map(checked.values, ({ amount }): Target => {
      switch (draft.kind) {
        case "Weekly":
          return { _tag: "Weekly", amount, weekday: draft.weekday, next: draft.next }
        case "Custom":
          return { _tag: "Custom", amount, behavior: draft.behavior }
        default:
          return { _tag: "Monthly", amount, dueDay: draft.dueDay, next: draft.next }
      }
    })
  }
}

export const submitted = (
  draft: TargetDraft
): { readonly draft: TargetDraft; readonly target: Option.Option<Target> } => {
  if (draft.kind !== "Yearly") return undated(draft)
  const checked = datedForm.submit(draft)

  return {
    draft: checked.draft,
    target: Option.map(checked.values, ({ amount, date }): Target => ({
      _tag: "Yearly",
      amount,
      date,
      next: draft.next
    }))
  }
}

export const typedAmount = (draft: TargetDraft): number =>
  Option.getOrElse(Schema.decodeOption(TargetAmountInput)(draft.amount.value), () => 0)
