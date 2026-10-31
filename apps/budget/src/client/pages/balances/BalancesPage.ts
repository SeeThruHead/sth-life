import type { Html, HtmlBuilder } from "foldkit/html"
import { defineView } from "foldkit/submodel"
import { BalanceReport } from "../../components/reports/BalanceReport.ts"
import type { Series } from "../../../domains/transactions/Balances.ts"
import type { Month } from "../../../kernel/Month.ts"
import { balanceProps } from "./props.ts"
import type { Message, Model } from "./update.ts"

export type Props = {
  readonly series: ReadonlyArray<Series<string>>
  readonly months: ReadonlyArray<Month>
  readonly ui: Model
}

export const page = (props: Props, h: HtmlBuilder<Message>): Html =>
  BalanceReport(h, balanceProps(props.series, props.months, props.ui))

export const view = defineView<Props, Message>((props, h) => page(props, h))
