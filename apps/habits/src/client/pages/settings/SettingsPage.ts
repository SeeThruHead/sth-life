import { Option } from "effect"
import type { Html, HtmlBuilder } from "foldkit/html"
import { defineView } from "foldkit/submodel"
import { Button } from "@sth-life/framework/client/components/controls/Button.ts"
import { DownloadLink } from "@sth-life/framework/client/components/controls/DownloadLink.ts"
import { AdminBackupRows } from "@sth-life/framework/client/components/settings/AdminBackupRows.ts"
import * as AdminBackup from "@sth-life/framework/client/AdminBackup.ts"
import { Segmented } from "@sth-life/framework/client/components/controls/Segmented.ts"
import { Stepper } from "@sth-life/framework/client/components/controls/Stepper.ts"
import { TextControl } from "@sth-life/framework/client/components/controls/TextField.ts"
import { Toggle } from "@sth-life/framework/client/components/controls/Toggle.ts"
import { Card } from "@sth-life/framework/client/components/layout/Card.ts"
import { Columns } from "@sth-life/framework/client/components/layout/Columns.ts"
import { PageHeader } from "@sth-life/framework/client/components/layout/PageHeader.ts"
import { Screen } from "@sth-life/framework/client/components/layout/Screen.ts"
import { Section } from "@sth-life/framework/client/components/layout/Section.ts"
import { Stack } from "@sth-life/framework/client/components/layout/Stack.ts"
import { PaletteGrid, PaletteOption } from "@sth-life/framework/client/components/settings/PalettePicker.ts"
import { SecretBox } from "@sth-life/framework/client/components/settings/SecretBox.ts"
import {
  SettingControls,
  SettingRow,
  SettingText,
  SettingValue
} from "@sth-life/framework/client/components/settings/SettingRow.ts"
import type { ApiTokenSummary } from "@sth-life/framework/identity/ApiToken.ts"
import type { Preferences, Reminder } from "@sth-life/habits-domain/settings/Preferences.ts"
import type { PushState } from "../../api/BrowserPush.ts"
import { slotLabels } from "../../lib/wording.ts"
import { looks, palettes } from "@sth-life/framework/client/theme/themes.ts"
import { Message } from "./update.ts"
import type { BackupState, BackupSummary, Model } from "./update.ts"

export type Props = {
  readonly ui: Model
  readonly preferences: Preferences
  readonly tokens: ReadonlyArray<ApiTokenSummary>
  readonly displayName: string
  readonly username: string | null
  readonly origin: string
}

export const clockTime = (minutes: number): string => {
  const hour = Math.floor(minutes / 60)
  const suffix = hour >= 12 ? "PM" : "AM"

  return `${hour % 12 === 0 ? 12 : hour % 12}:${String(minutes % 60).padStart(2, "0")} ${suffix}`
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

const day = (h: HtmlBuilder<Message>, props: Props): Html =>
  group(h, props, "Your day", [
    SettingRow(h, {
      first: true,
      children: [SettingText(h, { label: "Week starts" }), SettingValue(h, { text: "Sunday" })]
    }),
    SettingRow(h, {
      children: [
        SettingText(h, { label: "Day ends at", hint: "Taps before this count for the day before" }),
        Stepper(h, {
          label: "day end",
          value: clockTime(props.preferences.dayCutoffHour * 60),
          onLess: Message.SteppedCutoff({ by: -1 }),
          onMore: Message.SteppedCutoff({ by: 1 })
        })
      ]
    }),
    SettingRow(h, {
      children: [SettingText(h, { label: "Time zone" }), SettingValue(h, { text: props.preferences.timeZone })]
    })
  ])

const away = (h: HtmlBuilder<Message>, props: Props): Html =>
  group(h, props, "Away", [
    SettingRow(h, {
      first: true,
      children: [
        SettingText(h, { label: "I'm away", hint: "Targets drop while you travel" }),
        Toggle(h, { label: "I'm away", on: props.preferences.away, onToggle: Message.ToggledAway() })
      ]
    }),
    SettingRow(h, {
      children: [
        SettingText(h, { label: "Targets while away", hint: "Share of the usual target" }),
        Stepper(h, {
          label: "away share",
          value: `${props.preferences.awayShare}%`,
          onLess: Message.SteppedAwayShare({ by: -10 }),
          onMore: Message.SteppedAwayShare({ by: 10 })
        })
      ]
    })
  ])

const pushHints: { readonly [state in PushState]: string } = {
  checking: "Checking this device…",
  unsupported: "Open habits from your Home Screen icon to get them",
  off: "Off on this device",
  blocked: "Blocked in your phone's Settings",
  on: "On for this device"
}

const pushControls = (h: HtmlBuilder<Message>, state: PushState): ReadonlyArray<Html> => {
  if (state === "off") return [Button(h, { label: "Turn on", onPress: Message.PressedEnablePush() })]

  if (state === "blocked")
    return [Button(h, { label: "Try again", onPress: Message.PressedEnablePush(), tone: "quiet" })]

  if (state === "on") return [Button(h, { label: "Turn off", onPress: Message.PressedDisablePush(), tone: "quiet" })]

  return []
}

const notifications = (h: HtmlBuilder<Message>, props: Props): Html =>
  group(h, props, "Notifications", [
    SettingRow(h, {
      first: true,
      children: [
        SettingText(h, { label: "This device", hint: pushHints[props.ui.push] }),
        ...pushControls(h, props.ui.push)
      ]
    }),
    ...(props.ui.push === "on"
      ? [
          SettingRow(h, {
            children: [
              SettingText(h, { label: "Test notification", hint: "Goes to every device that has them on" }),
              Button(h, { label: "Send a test", onPress: Message.PressedTestPush(), tone: "quiet" })
            ]
          })
        ]
      : []),
    ...Option.match(props.ui.pushNote, {
      onNone: () => [],
      onSome: (text) => [SettingRow(h, { children: [SettingText(h, { label: text })] })]
    })
  ])

const reminderRow = (h: HtmlBuilder<Message>, reminder: Reminder, first: boolean): Html =>
  SettingRow(h, {
    first,
    children: [
      SettingText(h, { label: slotLabels[reminder.slot], hint: reminder.on ? clockTime(reminder.minute) : "Off" }),
      SettingControls(h, {
        children: [
          ...(reminder.on
            ? [
                Stepper(h, {
                  label: `${reminder.slot} time`,
                  value: clockTime(reminder.minute),
                  onLess: Message.SteppedReminder({ slot: reminder.slot, by: -30 }),
                  onMore: Message.SteppedReminder({ slot: reminder.slot, by: 30 })
                })
              ]
            : []),
          Toggle(h, {
            label: `${slotLabels[reminder.slot]} reminder`,
            on: reminder.on,
            onToggle: Message.ToggledReminder({ slot: reminder.slot })
          })
        ]
      })
    ]
  })

const reminders = (h: HtmlBuilder<Message>, props: Props): Html =>
  group(
    h,
    props,
    "Reminders",
    props.preferences.reminders.map((reminder, index) => reminderRow(h, reminder, index === 0))
  )

const secretLines = (props: Props, secret: string) => [
  secret,
  `claude mcp add --transport http habits ${props.origin}/mcp --header "Authorization: Bearer ${secret}"`
]

const agents = (h: HtmlBuilder<Message>, props: Props): Html =>
  group(h, props, "Agents", [
    ...props.tokens.map((token, index) =>
      SettingRow(h, {
        first: index === 0,
        children: [
          SettingText(h, { label: token.name, hint: "Can read and change your habits over MCP" }),
          Button(h, { label: "Revoke", onPress: Message.RevokedToken({ id: token.id }), tone: "danger" })
        ]
      })
    ),
    SettingRow(h, {
      first: props.tokens.length === 0,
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

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`

const summaryText = (summary: BackupSummary): string =>
  [
    plural(summary.habits, "habit", "habits"),
    plural(summary.categories, "category", "categories"),
    plural(summary.entries, "tap, undo or slip", "taps, undos and slips"),
    plural(summary.boards, "dashboard", "dashboards")
  ].join(", ")

const exportControl = (h: HtmlBuilder<Message>, backup: BackupState): Html => {
  if (backup._tag === "Ready")
    return DownloadLink(h, { label: "Save file", href: backup.href, fileName: backup.fileName })

  if (backup._tag === "Preparing") return SettingValue(h, { text: "Preparing…" })

  return Button(h, { label: "Export", onPress: Message.PressedExport(), tone: "quiet" })
}

const restoreHints: { readonly [tag in BackupState["_tag"]]?: string } = {
  Checking: "Reading the file…",
  Restoring: "Importing…"
}

const restoreHint = (backup: BackupState): string => {
  if (backup._tag === "Confirming") return `This file has ${summaryText(backup.summary)}. Import it?`

  if (backup._tag === "Restored") return `Imported ${summaryText(backup.summary)}.`

  if (backup._tag === "Failed") return backup.reason

  return restoreHints[backup._tag] ?? "Only into an account with no habits yet"
}

const restoreControls = (h: HtmlBuilder<Message>, backup: BackupState): ReadonlyArray<Html> => {
  if (backup._tag === "Confirming")
    return [
      Button(h, { label: "Import", onPress: Message.ConfirmedRestore() }),
      Button(h, { label: "Cancel", onPress: Message.CancelledRestore(), tone: "quiet" })
    ]

  if (backup._tag === "Checking" || backup._tag === "Restoring") return []

  return [Button(h, { label: "Choose file", onPress: Message.PressedRestore(), tone: "quiet" })]
}

const backups = (h: HtmlBuilder<Message>, props: Props): Html =>
  group(h, props, "Your data", [
    SettingRow(h, {
      first: true,
      children: [
        SettingText(h, {
          label: "Export my data",
          hint: "Your habits, taps and dashboards as one file you can import later"
        }),
        exportControl(h, props.ui.backup)
      ]
    }),
    SettingRow(h, {
      children: [
        SettingText(h, { label: "Import my data", hint: restoreHint(props.ui.backup) }),
        SettingControls(h, { children: restoreControls(h, props.ui.backup) })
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
    app: "habits",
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
      day(h, props),
      away(h, props),
      notifications(h, props),
      reminders(h, props),
      agents(h, props),
      backups(h, props),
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
            children: [appearance(h, props), agents(h, props), backups(h, props), ...admin(h, props)]
          }),
          Stack(h, {
            gap: 0,
            children: [day(h, props), away(h, props), notifications(h, props), reminders(h, props), account(h, props)]
          })
        ]
      })
    ]
  })

export const view = defineView<Props, Message>(page)

export const deskView = defineView<Props, Message>(deskPage)
