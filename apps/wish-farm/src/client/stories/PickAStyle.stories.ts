import type { Meta, StoryObj } from "@storybook/html-vite"
import { expect, waitFor } from "storybook/test"
import { looks, palettes } from "@sth-life/framework/client/theme/themes.ts"
import { appearanceOf } from "@sth-life/framework/client/stories/globals.ts"
import type { Globals } from "@sth-life/framework/client/stories/globals.ts"
import { labelled, row } from "@sth-life/framework/client/stories/mount.ts"
import * as Programs from "./programs.ts"

const meta: Meta = { title: "Pick a style", parameters: { layout: "fullscreen" } }

export default meta

type Context = { readonly globals: Globals }

export const Palettes: StoryObj = {
  render: (_args, { globals }: Context) =>
    row(
      palettes.flatMap(([palette, label]) => [
        labelled(`${label}, light`, Programs.settings({ ...appearanceOf(globals), palette, mode: "light" }, "phone")),
        labelled(`${label}, dark`, Programs.settings({ ...appearanceOf(globals), palette, mode: "dark" }, "phone"))
      ]),
      true
    ),
  play: async ({ canvas }) => {
    await waitFor(() => expect(canvas.getAllByRole("heading", { name: "Settings" })).toHaveLength(palettes.length * 2))
  }
}

export const Styles: StoryObj = {
  render: (_args, { globals }: Context) =>
    row(looks.map(([look, label]) => labelled(label, Programs.settings({ ...appearanceOf(globals), look }, "phone")))),
  play: async ({ canvas }) => {
    await waitFor(() => expect(canvas.getAllByRole("heading", { name: "Settings" })).toHaveLength(looks.length))
  }
}
