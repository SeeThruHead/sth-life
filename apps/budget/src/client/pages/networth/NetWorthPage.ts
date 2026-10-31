import type { Html, HtmlBuilder } from "foldkit/html"
import { defineView } from "foldkit/submodel"
import { NetWorthReport } from "../../components/reports/NetWorthReport.ts"
import type { NetWorthMonth } from "../../../domains/transactions/NetWorth.ts"
import { netWorthProps } from "./props.ts"
import { Message } from "./update.ts"
import type { Model } from "./update.ts"

export type Props = { readonly months: ReadonlyArray<NetWorthMonth>; readonly ui: Model }

export const page = (props: Props, h: HtmlBuilder<Message>): Html =>
  NetWorthReport(h, {
    ...netWorthProps(props.months, props.ui),
    messages: { select: (index) => Message.Selected({ index }), flip: Message.Flipped() }
  })

export const view = defineView<Props, Message>((props, h) => page(props, h))
