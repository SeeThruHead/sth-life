import type { Html, HtmlBuilder } from "foldkit/html"
import { EmptyState } from "@sth-life/framework/client/components/layout/EmptyState.ts"
import { PageHeader } from "@sth-life/framework/client/components/layout/PageHeader.ts"
import { Screen } from "@sth-life/framework/client/components/layout/Screen.ts"
import type { Look } from "@sth-life/framework/client/theme/themes.ts"

export type Props = { readonly look: Look }

export const page = <M>(props: Props, h: HtmlBuilder<M>): Html =>
  Screen(h, {
    children: [
      PageHeader(h, { look: props.look, title: "Budget" }),
      EmptyState(h, { title: "Nothing budgeted yet", text: "Categories and accounts come next." })
    ]
  })
