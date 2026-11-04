import type { Meta, StoryObj } from "@storybook/html-vite"
import { Option } from "effect"
import * as Form from "@sth-life/framework/Form.ts"
import { CategoryNameInput } from "@sth-life/habits-domain/catalogue/Category.ts"
import { TextField } from "@sth-life/framework/client/components/controls/TextField.ts"
import { Stack } from "@sth-life/framework/client/components/layout/Stack.ts"
import { appearanceOf } from "@sth-life/framework/client/stories/globals.ts"
import type { Globals } from "@sth-life/framework/client/stories/globals.ts"
import { gallery, press } from "@sth-life/framework/client/stories/gallery.ts"
import { labelled, row } from "@sth-life/framework/client/stories/mount.ts"
import * as Programs from "./programs.ts"
import * as Habits from "../pages/habits/update.ts"

const meta: Meta = { title: "Forms", parameters: { layout: "fullscreen" } }

export default meta

type Context = { readonly globals: Globals }

const check = Form.validate(CategoryNameInput)

const opened = (name: Form.Text) => ({ ...Habits.initial, category: Option.some({ name, hue: "sky" as const }) })

export const CategoryEditor: StoryObj = {
  name: "Category editor (type, tab away, add)",
  render: (_args, { globals }: Context) =>
    row([
      labelled("Untouched", Programs.habits(appearanceOf(globals), "phone", opened(Form.blank))),
      labelled(
        "Left with 81 characters",
        Programs.habits(appearanceOf(globals), "phone", opened(check("x".repeat(81))))
      ),
      labelled("Submitted empty", Programs.habits(appearanceOf(globals), "phone", opened(check(""))))
    ])
}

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
            field: Form.filled("Fitn"),
            placeholder: "Fitness",
            onChange: press,
            onLeave: press("left")
          }),
          TextField(h, {
            label: "Valid",
            inputLabel: "Valid",
            field: check("Fitness"),
            placeholder: "Fitness",
            onChange: press,
            onLeave: press("left")
          }),
          TextField(h, {
            label: "Invalid",
            inputLabel: "Invalid",
            field: check(""),
            placeholder: "Fitness",
            onChange: press,
            onLeave: press("left")
          })
        ]
      })
    )
}
