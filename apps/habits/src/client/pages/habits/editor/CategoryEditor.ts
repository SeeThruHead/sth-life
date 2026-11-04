import type { Html, HtmlBuilder } from "foldkit/html"
import type * as Form from "@sth-life/framework/Form.ts"
import { Button } from "@sth-life/framework/client/components/controls/Button.ts"
import { Field } from "@sth-life/framework/client/components/controls/Field.ts"
import { Swatches } from "../../../components/controls/Swatches.ts"
import { TextField } from "@sth-life/framework/client/components/controls/TextField.ts"
import { PageHeader } from "@sth-life/framework/client/components/layout/PageHeader.ts"
import { Stack } from "@sth-life/framework/client/components/layout/Stack.ts"
import type { Hue } from "@sth-life/habits-domain/catalogue/Hue.ts"
import { hueVar, hues } from "../../../theme/hues.ts"
import type { Look } from "@sth-life/framework/client/theme/themes.ts"

export type CategoryEditorProps<M> = {
  readonly look: Look
  readonly name: Form.Text
  readonly hue: Hue
  readonly onName: (name: string) => M
  readonly onNameLeft: M
  readonly onHue: (hue: Hue) => M
  readonly onSave: M
  readonly onCancel: M
}

export const CategoryEditor = <M>(h: HtmlBuilder<M>, props: CategoryEditorProps<M>): Html =>
  Stack(h, {
    gap: 0,
    children: [
      PageHeader(h, {
        look: props.look,
        title: "New category",
        actions: [Button(h, { label: "Cancel", onPress: props.onCancel, tone: "quiet" })]
      }),
      TextField(h, {
        label: "Name",
        inputLabel: "Category name",
        field: props.name,
        placeholder: "Fitness",
        onChange: props.onName,
        onLeave: props.onNameLeft
      }),
      Field(h, {
        label: "Colour",
        children: [
          Swatches(h, {
            label: "Colour",
            options: hues.map(([hue, label]) => ({ value: hue, label, color: hueVar(hue) })),
            selected: props.hue,
            onChoose: props.onHue
          })
        ]
      }),
      Stack(h, { direction: "row", children: [Button(h, { label: "Add category", onPress: props.onSave })] })
    ]
  })
