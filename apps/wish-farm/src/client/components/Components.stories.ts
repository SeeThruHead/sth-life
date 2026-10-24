import type { Meta, StoryObj } from "@storybook/html-vite"
import { expect } from "storybook/test"
import { gallery, press } from "@sth-life/framework/client/stories/gallery.ts"
import { appearanceOf } from "@sth-life/framework/client/stories/globals.ts"
import type { Globals } from "@sth-life/framework/client/stories/globals.ts"
import { Button } from "@sth-life/framework/client/components/controls/Button.ts"
import { Segmented } from "@sth-life/framework/client/components/controls/Segmented.ts"
import { TextInput } from "@sth-life/framework/client/components/controls/TextInput.ts"
import { Notice } from "@sth-life/framework/client/components/layout/Notice.ts"
import { Stack } from "@sth-life/framework/client/components/layout/Stack.ts"
import { Feed, FeedHead, FeedItem, FeedLine, Shares } from "./plan/Feed.ts"

const meta: Meta = { title: "Components", parameters: { layout: "fullscreen" } }

export default meta

type Context = { readonly globals: Globals }

export const Controls: StoryObj = {
  render: (_args, { globals }: Context) => {
    const appearance = appearanceOf(globals)

    return gallery(appearance, "controls", (h) =>
      Stack(h, {
        gap: 20,
        children: [
          Stack(h, {
            direction: "row",
            children: [
              Button(h, { label: "Save", onPress: press("save") }),
              Button(h, { label: "Cancel", onPress: press("cancel"), tone: "quiet" }),
              Button(h, { label: "Drop", onPress: press("drop"), tone: "danger" })
            ]
          }),
          Segmented(h, {
            look: appearance.look,
            label: "Horizon",
            options: [
              { value: "12", label: "1y" },
              { value: "24", label: "2y" },
              { value: "36", label: "3y" }
            ],
            selected: "36",
            onChoose: press
          }),
          Segmented(h, {
            look: appearance.look,
            label: "View",
            wide: true,
            options: [
              { value: "timeline", label: "Timeline" },
              { value: "calendar", label: "Calendar" }
            ],
            selected: "timeline",
            onChoose: press
          }),
          TextInput(h, { label: "Name", value: "Car payment", placeholder: "Expense name", onChange: press }),
          Notice(h, { text: "You're offline.", onDismiss: press("dismiss") })
        ]
      })
    )
  },
  play: async ({ canvas }) => {
    const horizon = await canvas.findByRole("group", { name: "Horizon" })
    await expect(horizon).toBeVisible()
    await expect(canvas.getByRole("button", { name: "3y" })).toHaveAttribute("aria-pressed", "true")
    await expect(canvas.getByRole("button", { name: "1y" })).toHaveAttribute("aria-pressed", "false")
    await expect(canvas.getByRole("textbox", { name: "Name" })).toHaveValue("Car payment")
    await expect(canvas.getByRole("alert")).toHaveTextContent("You're offline.")
  }
}

export const OnePayday: StoryObj = {
  name: "Timeline with one payday",
  render: (_args, { globals }: Context) =>
    gallery(appearanceOf(globals), "one-payday", (h) =>
      Feed(h, {
        label: "Wish Farm timeline",
        children: [
          FeedItem(h, {
            day: "2026-10-30",
            date: "Fri 30 Oct",
            tone: "pay",
            first: true,
            last: true,
            children: [
              FeedHead(h, { title: "Pay", amount: "+$7,312.73" }),
              FeedLine(h, { label: "Expenses to the next pay", amount: "−$4,741" }),
              Shares(h, {
                label: "To your wishes",
                shares: [
                  { amount: "$1,700", name: "Tablet", after: "full 🎉", full: true },
                  { amount: "$982.72", name: "Savings 2026", after: "$6,002.72 of $11,000", full: false }
                ]
              })
            ]
          })
        ]
      })
    ),
  play: async ({ canvas }) => {
    const list = await canvas.findByRole("list", { name: "Wish Farm timeline" })
    await expect(list).toHaveTextContent("Tabletfull 🎉")
  }
}
