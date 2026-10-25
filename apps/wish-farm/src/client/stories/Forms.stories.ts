import type { Meta, StoryObj } from "@storybook/html-vite"
import * as Form from "@sth-life/framework/Form.ts"
import { ApiTokenNameInput } from "@sth-life/framework/identity/ApiToken.ts"
import { TextField } from "@sth-life/framework/client/components/controls/TextField.ts"
import { Stack } from "@sth-life/framework/client/components/layout/Stack.ts"
import { appearanceOf } from "@sth-life/framework/client/stories/globals.ts"
import type { Globals } from "@sth-life/framework/client/stories/globals.ts"
import { gallery, press } from "@sth-life/framework/client/stories/gallery.ts"

const meta: Meta = { title: "Forms", parameters: { layout: "fullscreen" } }

export default meta

type Context = { readonly globals: Globals }

const check = Form.validate(ApiTokenNameInput)

export const TextFieldStates: StoryObj = {
  name: "Text field states",
  render: (_args, { globals }: Context) =>
    gallery(appearanceOf(globals), "text-field", (h) =>
      Stack(h, {
        gap: 0,
        children: [
          TextField(h, {
            label: "Not judged yet",
            inputLabel: "Untouched",
            field: Form.filled("Clau"),
            placeholder: "Claude Code",
            onChange: press,
            onLeave: press("left")
          }),
          TextField(h, {
            label: "Valid",
            inputLabel: "Valid",
            field: check("Claude Code"),
            placeholder: "Claude Code",
            onChange: press,
            onLeave: press("left")
          }),
          TextField(h, {
            label: "Invalid",
            inputLabel: "Invalid",
            field: check(""),
            placeholder: "Claude Code",
            onChange: press,
            onLeave: press("left")
          })
        ]
      })
    )
}
