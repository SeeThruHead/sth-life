import type { Html, HtmlBuilder } from "foldkit/html"
import { defineView } from "foldkit/submodel"
import { Button } from "@sth-life/framework/client/components/controls/Button.ts"
import { TextControl, TextField } from "@sth-life/framework/client/components/controls/TextField.ts"
import { Centered } from "@sth-life/framework/client/components/layout/Centered.ts"
import { Form } from "@sth-life/framework/client/components/layout/Form.ts"
import { StartChoice, StartChoices } from "../../components/layout/StartChoice.ts"
import type { YnabCopy } from "../../../features/ynab/contract.ts"
import { Message } from "./update.ts"
import type { Model } from "./update.ts"

export type Props = { readonly ui: Model; readonly ynab: YnabCopy; readonly copyElsewhere: boolean }

const freshHint = "Name it, then add your accounts and categories."

const copyHint =
  "Budget starts on the 1st of this month with every account's balance and what each category carries in, then copies every transaction, assignment and scheduled transaction from YNAB, every hour. YNAB stays as it is."

const connectHint = "Paste a personal access token from YNAB's Developer Settings to copy your YNAB budget instead."

const fresh = (props: Props, h: HtmlBuilder<Message>): Html =>
  StartChoice(h, {
    title: "Start fresh",
    hint: freshHint,
    children: [
      Form(h, {
        label: "Start fresh",
        onSubmit: Message.Submitted(),
        children: [
          TextField(h, {
            label: "Budget name",
            inputLabel: "Budget name",
            field: props.ui.name,
            placeholder: "Household",
            onChange: (name) => Message.ChangedName({ name }),
            onLeave: Message.LeftName()
          }),
          Button(h, {
            label: props.ui.creating ? "Creating…" : "Create budget",
            onPress: Message.Submitted(),
            submit: true
          })
        ]
      })
    ]
  })

const working = (props: Props, label: string, onPress: Message): { label: string; onPress: Message } => ({
  label: props.ui.ynabWorking ? "Working…" : label,
  onPress
})

const copy = (props: Props, h: HtmlBuilder<Message>, planName: string): Html =>
  StartChoice(h, {
    title: `Copy ${planName} from YNAB`,
    hint: copyHint,
    after: true,
    children: [Button(h, { ...working(props, "Start the copy", Message.PressedStartCopy()), tone: "quiet" })]
  })

const copying = (h: HtmlBuilder<Message>, planName: string): Html =>
  StartChoice(h, {
    title: `Copying ${planName} from YNAB`,
    hint: "Your budget opens here as soon as the first sync finishes.",
    after: true,
    children: []
  })

const ynabChoice = (props: Props, h: HtmlBuilder<Message>): ReadonlyArray<Html> => {
  const planName = props.ynab.connected

  if (props.copyElsewhere) return []

  if (planName === null) return [connect(props, h)]

  if (props.ynab.copy !== null) return [copying(h, planName)]

  return [copy(props, h, planName)]
}

const connect = (props: Props, h: HtmlBuilder<Message>): Html =>
  StartChoice(h, {
    title: "Copy from YNAB",
    hint: props.ynab.problem ?? connectHint,
    after: true,
    children: TextControl(h, {
      inputLabel: "YNAB token",
      field: props.ui.ynabToken,
      placeholder: "Personal access token",
      onChange: (token) => Message.ChangedYnabToken({ token }),
      onLeave: Message.LeftYnabToken(),
      action: Button(h, { ...working(props, "Connect", Message.PressedConnectYnab()), tone: "quiet" })
    })
  })

export const page = (props: Props, h: HtmlBuilder<Message>): Html =>
  Centered(h, {
    title: "Start your budget",
    children: [
      StartChoices(h, {
        children: [fresh(props, h), ...ynabChoice(props, h)]
      })
    ]
  })

export const view = defineView<Props, Message>(page)
