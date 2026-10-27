import { Option } from "effect"
import type { Html, HtmlBuilder } from "foldkit/html"
import { defineView } from "foldkit/submodel"
import { Button } from "@sth-life/framework/client/components/controls/Button.ts"
import { AdminBackupRows } from "@sth-life/framework/client/components/settings/AdminBackupRows.ts"
import * as AdminBackup from "@sth-life/framework/client/AdminBackup.ts"
import { Segmented } from "@sth-life/framework/client/components/controls/Segmented.ts"
import { TextControl } from "@sth-life/framework/client/components/controls/TextField.ts"
import { Card } from "@sth-life/framework/client/components/layout/Card.ts"
import { Columns } from "@sth-life/framework/client/components/layout/Columns.ts"
import { PageHeader } from "@sth-life/framework/client/components/layout/PageHeader.ts"
import { Screen } from "@sth-life/framework/client/components/layout/Screen.ts"
import { Section } from "@sth-life/framework/client/components/layout/Section.ts"
import { Stack } from "@sth-life/framework/client/components/layout/Stack.ts"
import { PaletteGrid, PaletteOption } from "@sth-life/framework/client/components/settings/PalettePicker.ts"
import { SecretBox } from "@sth-life/framework/client/components/settings/SecretBox.ts"
import { SettingRow, SettingText, SettingValue } from "@sth-life/framework/client/components/settings/SettingRow.ts"
import type { ApiTokenSummary } from "@sth-life/framework/identity/ApiToken.ts"
import type { Preferences } from "@sth-life/framework/identity/Preferences.ts"
import { looks, palettes } from "@sth-life/framework/client/theme/themes.ts"
import { Toggle } from "@sth-life/framework/client/components/controls/Toggle.ts"
import { Message } from "./update.ts"
import type { Model } from "./update.ts"

export type Props = {
  readonly ui: Model
  readonly preferences: Preferences
  readonly tokens: ReadonlyArray<ApiTokenSummary>
  readonly displayName: string
  readonly username: string | null
  readonly origin: string
  readonly demo: boolean
}

const group = (h: HtmlBuilder<Message>, props: Props, title: string, rows: ReadonlyArray<Html>): Html =>
  Section(h, {
    look: props.preferences.appearance.look,
    title,
    spaced: true,
    children: [Card(h, { look: props.preferences.appearance.look, children: rows })]
  })

const appearance = (h: HtmlBuilder<Message>, props: Props): Html => {
  const current = props.preferences.appearance

  return group(h, props, "Appearance", [
    SettingRow(h, {
      first: true,
      children: [
        SettingText(h, { label: "Style" }),
        Segmented(h, {
          look: current.look,
          label: "Style",
          options: looks.map(([value, label]) => ({ value, label })),
          selected: current.look,
          onChoose: (look) => Message.ChoseLook({ look })
        })
      ]
    }),
    SettingRow(h, {
      children: [
        SettingText(h, { label: "Theme" }),
        Segmented(h, {
          look: current.look,
          label: "Theme",
          options: [
            { value: "light", label: "Light" },
            { value: "dark", label: "Dark" }
          ],
          selected: current.mode,
          onChoose: (mode) => Message.ChoseMode({ mode })
        })
      ]
    }),
    SettingRow(h, {
      stacked: true,
      children: [
        SettingText(h, { label: "Palette" }),
        PaletteGrid(h, {
          children: palettes.map(([palette, label]) =>
            PaletteOption(h, {
              preview: { ...current, palette },
              label,
              selected: current.palette === palette,
              onChoose: Message.ChosePalette({ palette })
            })
          )
        })
      ]
    })
  ])
}

const money = (h: HtmlBuilder<Message>, props: Props): Html =>
  group(h, props, "Money", [
    SettingRow(h, {
      first: true,
      children: [
        SettingText(h, { label: "Time zone", hint: "Dates are read in this zone" }),
        SettingValue(h, { text: props.preferences.timeZone })
      ]
    })
  ])

const secretLines = (props: Props, secret: string) => [
  secret,
  `claude mcp add --transport http budget ${props.origin}/mcp --header "Authorization: Bearer ${secret}"`
]

const hideHint =
  'Every amount and name your agent reads says "hidden". It can still change things you describe, but it can\'t tell you how much is in a category or which one is which. Anything you tell it yourself, it knows. For complete privacy, use a local agent, so nothing leaves your network.'

const demoHint =
  "Hides every amount on screen in this browser, so you can show Budget without your numbers. Nothing you have saved changes, and amounts can't be typed while it's on."

const demoMode = (h: HtmlBuilder<Message>, props: Props): Html =>
  group(h, props, "Showing the app", [
    SettingRow(h, {
      first: true,
      children: [
        SettingText(h, { label: "Demo mode", hint: demoHint }),
        Toggle(h, { label: "Demo mode", on: props.demo, onToggle: Message.ChoseDemoMode({ on: !props.demo }) })
      ]
    })
  ])

const agents = (h: HtmlBuilder<Message>, props: Props): Html =>
  group(h, props, "Agents", [
    SettingRow(h, {
      first: true,
      children: [
        SettingText(h, {
          label: "Hide amounts and names from agents",
          hint: hideHint
        }),
        Toggle(h, {
          label: "Hide amounts and names from agents",
          on: props.preferences.hideFromAgents,
          onToggle: Message.ChoseHideFromAgents({ on: !props.preferences.hideFromAgents })
        })
      ]
    }),
    ...props.tokens.map((token) =>
      SettingRow(h, {
        first: false,
        children: [
          SettingText(h, { label: token.name, hint: "Can read and change your budget over MCP" }),
          Button(h, { label: "Revoke", onPress: Message.RevokedToken({ id: token.id }), tone: "danger" })
        ]
      })
    ),
    SettingRow(h, {
      first: false,
      stacked: true,
      children: [
        SettingText(h, { label: "Connect an agent", hint: "Claude Code, Codex or Claude Desktop" }),
        ...TextControl(h, {
          inputLabel: "Token name",
          field: props.ui.tokenName,
          placeholder: "Claude Code",
          onChange: (name) => Message.ChangedTokenName({ name }),
          onLeave: Message.LeftTokenName(),
          action: Button(h, { label: "Create token", onPress: Message.CreatedToken() })
        }),
        ...Option.match(props.ui.secret, {
          onNone: () => [],
          onSome: (secret) => [
            SecretBox(h, { label: "Copy this now. It won't be shown again.", lines: secretLines(props, secret) }),
            Button(h, { label: "Done", onPress: Message.DismissedSecret(), tone: "quiet" })
          ]
        })
      ]
    })
  ])

const account = (h: HtmlBuilder<Message>, props: Props): Html =>
  group(h, props, "Account", [
    SettingRow(h, {
      first: true,
      children: [
        SettingText(h, {
          label: props.displayName,
          hint: props.username === null ? "Signed in" : `Signed in as ${props.username}`
        }),
        Button(h, { label: "Log out", onPress: Message.PressedLogOut(), tone: "quiet" })
      ]
    })
  ])

const adminMessage = (message: AdminBackup.Message) => Message.Admin({ message })

const admin = (h: HtmlBuilder<Message>, props: Props): ReadonlyArray<Html> => {
  const rows = AdminBackupRows(h, {
    app: "Budget",
    state: props.ui.admin,
    backUp: adminMessage(AdminBackup.Message.PressedBackUp()),
    restore: adminMessage(AdminBackup.Message.PressedRestore()),
    confirm: adminMessage(AdminBackup.Message.ConfirmedRestore()),
    cancel: adminMessage(AdminBackup.Message.CancelledRestore())
  })

  return rows.length === 0 ? [] : [group(h, props, "Admin", rows)]
}

export const page = (props: Props, h: HtmlBuilder<Message>): Html =>
  Screen(h, {
    children: [
      PageHeader(h, { look: props.preferences.appearance.look, title: "Settings" }),
      appearance(h, props),
      demoMode(h, props),
      money(h, props),
      agents(h, props),
      ...admin(h, props),
      account(h, props)
    ]
  })

export const deskPage = (props: Props, h: HtmlBuilder<Message>): Html =>
  Stack(h, {
    gap: 0,
    children: [
      PageHeader(h, { look: props.preferences.appearance.look, title: "Settings" }),
      Columns(h, {
        template: "repeat(2, minmax(0, 1fr))",
        gap: 28,
        children: [
          Stack(h, {
            gap: 0,
            children: [appearance(h, props), demoMode(h, props), agents(h, props), ...admin(h, props)]
          }),
          Stack(h, { gap: 0, children: [money(h, props), account(h, props)] })
        ]
      })
    ]
  })

export const view = defineView<Props, Message>(page)

export const deskView = defineView<Props, Message>(deskPage)
