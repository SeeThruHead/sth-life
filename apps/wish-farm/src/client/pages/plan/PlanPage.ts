import type { Html, HtmlBuilder } from "foldkit/html"
import { EmptyState } from "../../components/layout/EmptyState.ts"
import { PageHeader } from "../../components/layout/PageHeader.ts"
import { Screen } from "../../components/layout/Screen.ts"
import type { Look } from "../../theme/themes.ts"

export type Props = { readonly look: Look }

export const page = <M>(props: Props, h: HtmlBuilder<M>): Html =>
  Screen(h, {
    children: [
      PageHeader(h, { look: props.look, title: "Plan" }),
      EmptyState(h, {
        title: "Nothing planned yet",
        text: "Your paycheques, bills and wishes will appear here as a timeline once they are set up."
      })
    ]
  })
