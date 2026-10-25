import type { Html, HtmlBuilder } from "foldkit/html"
import { EmptyState } from "@sth-life/framework/client/components/layout/EmptyState.ts"
import { PageHeader } from "@sth-life/framework/client/components/layout/PageHeader.ts"
import { Screen } from "@sth-life/framework/client/components/layout/Screen.ts"
import type { Look } from "@sth-life/framework/client/theme/themes.ts"
import { BudgetTable } from "../../components/budget/BudgetTable.ts"
import type { TableMessages } from "../../components/budget/BudgetTable.ts"
import { CategoryGroupId, CategoryId } from "../../../kernel/Ids.ts"
import { FocusInput } from "./mounts.ts"
import { tableFrom } from "./props.ts"
import { Message } from "./update.ts"
import type { Data, Model } from "./update.ts"

export type Props = { readonly look: Look }

export const page = <M>(props: Props, h: HtmlBuilder<M>): Html =>
  Screen(h, {
    children: [
      PageHeader(h, { look: props.look, title: "Budget" }),
      EmptyState(h, { title: "Nothing budgeted yet", text: "Categories and accounts come next." })
    ]
  })

const category = (id: string) => CategoryId.make(id)

const group = (id: string) => CategoryGroupId.make(id)

const messages: TableMessages<Message> = {
  toggleAll: Message.ToggledAllGroups(),
  checkAll: Message.CheckedAll(),
  toggleGroup: (id) => Message.ToggledGroup({ groupId: group(id) }),
  checkGroup: (id) => Message.CheckedGroup({ groupId: group(id) }),
  addCategory: (id) => Message.StartedAdding({ groupId: group(id) }),
  clickRow: (id) => Message.ClickedRow({ categoryId: category(id) }),
  checkRow: (id) => Message.CheckedRow({ categoryId: category(id) }),
  rename: (id) => Message.StartedRenaming({ categoryId: category(id) }),
  assign: (id) => Message.StartedAssigning({ categoryId: category(id) }),
  showActivity: (id) => Message.ShowedActivity({ categoryId: category(id) }),
  moveMoney: (id) => Message.ShowedMoveMoney({ categoryId: category(id) }),
  typed: (text) => Message.Typed({ text }),
  save: Message.Saved(),
  cancel: Message.Cancelled(),
  stay: Message.Stayed(),
  holdShift: (held) => Message.HeldShift({ held }),
  focus: FocusInput()
}

export type ScreenProps = { readonly data: Data; readonly ui: Model }

export const table = (props: ScreenProps, h: HtmlBuilder<Message>): Html =>
  BudgetTable(h, {
    ...tableFrom(props.data, props.ui),
    empty: "No categories yet. Add a category group to start.",
    messages
  })
