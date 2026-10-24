import type { Html, HtmlBuilder } from "foldkit/html"
import { defineView } from "foldkit/submodel"
import { LoginLink } from "@sth-life/framework/client/components/controls/LoginLink.ts"
import { Centered } from "@sth-life/framework/client/components/layout/Centered.ts"
import { page as passwordPage } from "./PasswordPage.ts"
import type { Props as PasswordProps } from "./PasswordPage.ts"
import type { Message } from "./update.ts"

export type Props = PasswordProps & { readonly pocketId: boolean }

export const page = (props: Props, h: HtmlBuilder<Message>): Html =>
  props.pocketId ? Centered(h, { title: "Wish Farm", children: [LoginLink(h)] }) : passwordPage(props, h)

export const view = defineView<Props, Message>(page)
