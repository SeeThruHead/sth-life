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
import type { Difference } from "../../../domains/ynab/Plan.ts"
import type { YnabCopy } from "../../../features/ynab/contract.ts"
import { momentText, monthTitle, money as moneyText } from "../../lib/format.ts"
import { longDay } from "@sth-life/kernel/Day.ts"
import { travelChoices } from "@sth-life/framework/TimeTravelContract.ts"
import type { Day } from "@sth-life/kernel/Day.ts"
import { Message } from "./update.ts"
import type { Model } from "./update.ts"
import type { CopyPlace } from "../../lib/budgets.ts"

export type Props = {
  readonly ui: Model
  readonly preferences: Preferences
  readonly tokens: ReadonlyArray<ApiTokenSummary>
  readonly displayName: string
  readonly username: string | null
  readonly origin: string
  readonly demo: boolean
  readonly ynab: YnabCopy
  readonly travelDay: Day | null
  readonly keyboard: Keyboard
  readonly enteredCleared: boolean | null
  readonly budgetName: string | null
  readonly copyPlace: CopyPlace
}

export type KeyRow = {
  readonly id: string
  readonly title: string
  readonly group: string
  readonly keys: ReadonlyArray<string>
  readonly shown: string
  readonly changed: boolean
}

export type Keyboard = {
  readonly mac: boolean
  readonly commands: ReadonlyArray<KeyRow>
  readonly conflicts: ReadonlyArray<string>
}

const keysHint = (mac: boolean): string =>
  `Write keys like Mod+z or Ctrl+a g w: Mod is ${mac ? "⌘" : "Ctrl"}, a space starts the next key of a sequence, and a comma adds another way to press it.`

const keyEditor = (h: HtmlBuilder<Message>, props: Props, row: KeyRow): ReadonlyArray<Html> => [
  ...TextControl(h, {
    inputLabel: `Keys for ${row.title}`,
    field: props.ui.keys,
    placeholder: "Ctrl+a g w",
    onChange: (text) => Message.ChangedKeys({ text }),
    onLeave: Message.LeftKeys(),
    action: Button(h, { label: "Save", onPress: Message.SavedKeys() })
  }),
  Button(h, { label: "Cancel", onPress: Message.CancelledKeys(), tone: "quiet" })
]

const keyActions = (h: HtmlBuilder<Message>, row: KeyRow): ReadonlyArray<Html> => [
  Button(h, {
    label: "Change",
    name: `Change keys for ${row.title}`,
    onPress: Message.EditedKeys({ id: row.id, keys: row.keys }),
    tone: "quiet"
  }),
  ...(row.changed
    ? [
        Button(h, {
          label: "Reset",
          name: `Reset keys for ${row.title}`,
          onPress: Message.ResetKeys({ id: row.id }),
          tone: "quiet"
        })
      ]
    : [])
]

const keyRow = (h: HtmlBuilder<Message>, props: Props, row: KeyRow): Html => {
  const editing = props.ui.keysFor === row.id

  return SettingRow(h, {
    stacked: editing,
    children: [
      SettingText(h, { label: row.title, hint: row.shown === "" ? "Not set" : row.shown }),
      ...(editing ? keyEditor(h, props, row) : keyActions(h, row))
    ]
  })
}

const keyboard = (h: HtmlBuilder<Message>, props: Props): Html =>
  group(h, props, "Keyboard", [
    SettingRow(h, {
      first: true,
      stacked: true,
      children: [
        SettingText(h, {
          label: "Every shortcut can be changed",
          hint: [keysHint(props.keyboard.mac), ...props.keyboard.conflicts].join(" ")
        }),
        ...(props.keyboard.commands.some((row) => row.changed)
          ? [Button(h, { label: "Reset all to the defaults", onPress: Message.ResetAllKeys(), tone: "quiet" })]
          : [])
      ]
    }),
    ...props.keyboard.commands.map((row) => keyRow(h, props, row))
  ])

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

const clearedHint =
  "Transactions you type in start cleared, so the cleared balance matches your bank as you go. Ones copied from YNAB or entered from a schedule keep their own."

const enteredCleared = (h: HtmlBuilder<Message>, on: boolean): Html =>
  SettingRow(h, {
    children: [
      SettingText(h, { label: "New transactions start cleared", hint: clearedHint }),
      Toggle(h, {
        label: "New transactions start cleared",
        on,
        onToggle: Message.ChoseEnteredCleared({ on: !on })
      })
    ]
  })

const money = (h: HtmlBuilder<Message>, props: Props): Html =>
  group(h, props, "Money", [
    SettingRow(h, {
      first: true,
      children: [
        SettingText(h, { label: "Time zone", hint: "Dates are read in this zone" }),
        SettingValue(h, { text: props.preferences.timeZone })
      ]
    }),
    ...(props.enteredCleared === null ? [] : [enteredCleared(h, props.enteredCleared)])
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

const connectHint =
  "Paste a personal access token from YNAB's Developer Settings. If you sign in with Pocket ID and connected YNAB in Wish Farm, you're connected already."

const startHint =
  "Budget starts on the 1st of this month with every account's balance and what each category carries in, then copies every transaction, assignment and scheduled transaction from YNAB, every hour. YNAB stays as it is."

const fieldNames: Readonly<Record<Difference["field"], string>> = {
  balance: "Balance",
  cleared: "Cleared balance",
  assigned: "Assigned",
  activity: "Activity",
  available: "Available",
  ready: "Ready to Assign"
}

const differenceRow = (h: HtmlBuilder<Message>, difference: Difference): Html =>
  SettingRow(h, {
    children: [
      SettingText(h, {
        label: difference.what === "ready" ? "Ready to Assign" : `${difference.name}, ${fieldNames[difference.field]}`,
        hint: `YNAB ${moneyText(difference.ynab)}, Budget ${moneyText(difference.budget)}`
      })
    ]
  })

const action = (h: HtmlBuilder<Message>, props: Props, label: string, onPress: Message): Html =>
  props.ui.ynabWorking ? SettingValue(h, { text: "Working…" }) : Button(h, { label, onPress, tone: "quiet" })

const notConnected = (h: HtmlBuilder<Message>, props: Props): ReadonlyArray<Html> => [
  SettingRow(h, {
    first: true,
    stacked: true,
    children: [
      SettingText(h, { label: "Connect YNAB", hint: props.ynab.problem ?? connectHint }),
      ...TextControl(h, {
        inputLabel: "YNAB token",
        field: props.ui.ynabToken,
        placeholder: "Personal access token",
        onChange: (token) => Message.ChangedYnabToken({ token }),
        onLeave: Message.LeftYnabToken(),
        action: action(h, props, "Connect", Message.PressedConnectYnab())
      })
    ]
  })
]

const notStarted = (h: HtmlBuilder<Message>, props: Props, planName: string): ReadonlyArray<Html> => [
  SettingRow(h, {
    first: true,
    children: [
      SettingText(h, { label: `Connected to ${planName}`, hint: startHint }),
      action(h, props, "Start the copy", Message.PressedStartCopy())
    ]
  })
]

type Copying = NonNullable<YnabCopy["copy"]>

const syncLine = (copy: Copying, timeZone: string): string => {
  if (copy.error !== null) return `The last sync failed: ${copy.error}`

  if (copy.syncedAt === null) return "Waiting for the first sync"

  return `Synced ${momentText(copy.syncedAt, timeZone)}, and every hour`
}

const auditRows = (h: HtmlBuilder<Message>, copy: Copying): ReadonlyArray<Html> => {
  if (copy.audit === null) return []
  const { differences } = copy.audit
  const month = ` for ${monthTitle(copy.audit.month)}`

  if (differences.length === 0)
    return [
      SettingRow(h, {
        children: [
          SettingText(h, {
            label: "Matches YNAB",
            hint: `Every account, category and Ready to Assign${month} agrees with YNAB.`
          })
        ]
      })
    ]

  return [
    SettingRow(h, {
      children: [
        SettingText(h, {
          label: `Differences from YNAB: ${differences.length}`,
          hint: `Checked after the last sync${month}.`
        })
      ]
    }),
    ...differences.map((difference) => differenceRow(h, difference))
  ]
}

const copying = (h: HtmlBuilder<Message>, props: Props, copy: Copying): ReadonlyArray<Html> => [
  SettingRow(h, {
    first: true,
    children: [
      SettingText(h, {
        label: `Copying ${copy.planName ?? "YNAB"} from ${monthTitle(copy.start)}`,
        hint: syncLine(copy, props.preferences.timeZone)
      }),
      action(h, props, "Sync now", Message.PressedSyncNow())
    ]
  }),
  ...auditRows(h, copy)
]

const elsewhere = (h: HtmlBuilder<Message>, name: string): ReadonlyArray<Html> => [
  SettingRow(h, {
    first: true,
    children: [
      SettingText(h, {
        label: `YNAB is copied into ${name}`,
        hint: "Open that budget to see its sync and audit. Each person keeps one copy of YNAB."
      })
    ]
  })
]

const ynabRows = (h: HtmlBuilder<Message>, props: Props): ReadonlyArray<Html> => {
  if (props.copyPlace._tag === "Elsewhere") return elsewhere(h, props.copyPlace.name)

  if (props.ynab.copy !== null) return copying(h, props, props.ynab.copy)

  if (props.ynab.connected === null) return notConnected(h, props)

  return notStarted(h, props, props.ynab.connected)
}

const ynab = (h: HtmlBuilder<Message>, props: Props): Html => group(h, props, "YNAB", ynabRows(h, props))

const freshHint =
  "A new budget with this one's category groups and categories, starting this month, without its accounts, transactions or targets. This budget stays as it is."

const deleteHint = "It leaves your budgets for good. If YNAB is copied into it, the copy stops; YNAB stays as it is."

const deleteRow = (h: HtmlBuilder<Message>, props: Props, name: string): Html =>
  props.ui.deleting
    ? SettingRow(h, {
        children: [
          SettingText(h, { label: `Delete ${name}?`, hint: deleteHint }),
          Stack(h, {
            direction: "row",
            gap: 8,
            children: [
              Button(h, { label: "Keep it", onPress: Message.CancelledDelete(), tone: "quiet" }),
              Button(h, { label: "Delete", onPress: Message.ConfirmedDelete(), tone: "danger" })
            ]
          })
        ]
      })
    : SettingRow(h, {
        children: [
          SettingText(h, { label: "Delete this budget", hint: deleteHint }),
          Button(h, { label: "Delete", onPress: Message.PressedDelete(), tone: "quiet" })
        ]
      })

const budgetRows = (h: HtmlBuilder<Message>, props: Props, name: string): ReadonlyArray<Html> => [
  SettingRow(h, {
    first: true,
    stacked: true,
    children: [
      SettingText(h, { label: "Name", hint: "Shown at the top of the sidebar and in the budget switcher." }),
      ...TextControl(h, {
        inputLabel: "Budget name",
        field: props.ui.budgetName,
        placeholder: name,
        onChange: (text) => Message.ChangedBudgetName({ text }),
        onLeave: Message.LeftBudgetName(),
        action: Button(h, { label: "Rename", onPress: Message.PressedRename(), tone: "quiet" })
      })
    ]
  }),
  SettingRow(h, {
    stacked: true,
    children: [
      SettingText(h, { label: "Make a fresh start", hint: freshHint }),
      ...TextControl(h, {
        inputLabel: "New budget's name",
        field: props.ui.freshName,
        placeholder: `${name} fresh start`,
        onChange: (text) => Message.ChangedFreshName({ text }),
        onLeave: Message.LeftFreshName(),
        action: Button(h, { label: "Fresh start", onPress: Message.PressedFreshStart(), tone: "quiet" })
      })
    ]
  }),
  deleteRow(h, props, name)
]

const budget = (h: HtmlBuilder<Message>, props: Props): ReadonlyArray<Html> =>
  props.budgetName === null ? [] : [group(h, props, "Budget", budgetRows(h, props, props.budgetName))]

const timeTravel = (h: HtmlBuilder<Message>, props: Props): ReadonlyArray<Html> => {
  if (props.travelDay === null) return []

  return [
    group(h, props, "Time travel", [
      SettingRow(h, {
        first: true,
        stacked: true,
        children: [
          SettingText(h, {
            label: `It's ${longDay(props.travelDay)} in this sandbox`,
            hint: "Every app in the sandbox moves together, and whatever was due in between runs. Time only goes forward."
          }),
          Stack(h, {
            direction: "row",
            gap: 8,
            children: travelChoices(props.travelDay).map((choice) =>
              Button(h, { label: choice.label, onPress: Message.ChoseTravelDay({ to: choice.to }), tone: "quiet" })
            )
          })
        ]
      })
    ])
  ]
}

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
      ...timeTravel(h, props),
      ...budget(h, props),
      ynab(h, props),
      appearance(h, props),
      keyboard(h, props),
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
            children: [
              appearance(h, props),
              keyboard(h, props),
              demoMode(h, props),
              agents(h, props),
              ...admin(h, props)
            ]
          }),
          Stack(h, {
            gap: 0,
            children: [...timeTravel(h, props), ...budget(h, props), ynab(h, props), money(h, props), account(h, props)]
          })
        ]
      })
    ]
  })

export const view = defineView<Props, Message>(page)

export const deskView = defineView<Props, Message>(deskPage)
