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
import type { Connection } from "../../../features/budget/contract.ts"
import { SettingRow, SettingText, SettingValue } from "@sth-life/framework/client/components/settings/SettingRow.ts"
import type { ApiTokenSummary } from "@sth-life/framework/identity/ApiToken.ts"
import type { Preferences } from "@sth-life/framework/identity/Preferences.ts"
import { looks, palettes } from "@sth-life/framework/client/theme/themes.ts"
import { Stepper } from "@sth-life/framework/client/components/controls/Stepper.ts"
import { Toggle } from "@sth-life/framework/client/components/controls/Toggle.ts"
import {
  borrowLimitStep,
  steppedBorrowLimit,
  steppedTreatShare,
  treatShareStep
} from "../../../domains/plan/Allocation.ts"
import type { Allocation } from "../../../domains/plan/Allocation.ts"
import { money as amount } from "../../lib/format.ts"
import { Message } from "./update.ts"
import type { Model } from "./update.ts"

export type Props = {
  readonly ui: Model
  readonly preferences: Preferences
  readonly tokens: ReadonlyArray<ApiTokenSummary>
  readonly displayName: string
  readonly username: string | null
  readonly origin: string
  readonly budget: Connection | null
  readonly allocation: Allocation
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
        SettingText(h, { label: "Time zone", hint: "Paydays and due dates are read in this zone" }),
        SettingValue(h, { text: props.preferences.timeZone })
      ]
    })
  ])

const chose = (allocation: Allocation) => Message.ChoseAllocation({ allocation })

const wishFarm = (h: HtmlBuilder<Message>, props: Props): Html => {
  const current = props.allocation

  return group(h, props, "Wish Farm", [
    SettingRow(h, {
      first: true,
      children: [
        SettingText(h, {
          label: "Treats get",
          hint: `${current.treatShare}% of each payday goes to the next treat, ${100 - current.treatShare}% to the next saving`
        }),
        Stepper(h, {
          label: "treat share",
          value: `${current.treatShare}%`,
          onLess: chose(steppedTreatShare(current, -treatShareStep)),
          onMore: chose(steppedTreatShare(current, treatShareStep))
        })
      ]
    }),
    SettingRow(h, {
      children: [
        SettingText(h, {
          label: "Borrow to finish a treat",
          hint: "Savings lends up to this to finish a treat a payday sooner, and gets it back the next payday"
        }),
        Stepper(h, {
          label: "borrow limit",
          value: amount(current.borrowLimit),
          onLess: chose(steppedBorrowLimit(current, -borrowLimitStep)),
          onMore: chose(steppedBorrowLimit(current, borrowLimitStep))
        })
      ]
    })
  ])
}

const secretLines = (props: Props, secret: string) => [
  secret,
  `claude mcp add --transport http wish-farm ${props.origin}/mcp --header "Authorization: Bearer ${secret}"`
]

const hideHint =
  'Your agent sees the order of your wishes and the day each one is paid for, but every amount and name reads "hidden". It can still reorder wishes, set deadlines and mark things bought, but it can\'t tell you how much you need or which wish is which. Anything you tell it yourself, it knows. For complete privacy, use a local agent, so nothing leaves your network.'

const demoHint =
  "Hides every amount on screen in this browser, so you can show Wish Farm without your numbers. Nothing you have saved changes, and amounts can't be typed while it's on."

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
          SettingText(h, { label: token.name, hint: "Can read and change your plan over MCP" }),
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

const connectedOn = (connection: Connection): string => `Connected ${connection.connectedAt.slice(0, 10)}`

const budgetRows = (h: HtmlBuilder<Message>, props: Props): ReadonlyArray<Html> =>
  props.budget === null
    ? [
        SettingRow(h, {
          first: true,
          stacked: true,
          children: [
            SettingText(h, {
              label: "Connect YNAB",
              hint: "Your targets and scheduled transactions become this plan's income and expenses"
            }),
            ...TextControl(h, {
              inputLabel: "YNAB token",
              field: props.ui.budgetToken,
              placeholder: "Personal access token",
              type: "password",
              onChange: (token) => Message.ChangedBudgetToken({ token }),
              onLeave: Message.LeftBudgetToken(),
              action: Button(h, { label: "Connect", onPress: Message.PressedConnectBudget() })
            })
          ]
        })
      ]
    : [
        SettingRow(h, {
          first: true,
          children: [
            SettingText(h, { label: `YNAB: ${props.budget.planName}`, hint: connectedOn(props.budget) }),
            Button(h, { label: "Refresh", onPress: Message.PressedRefreshBudget() })
          ]
        }),
        ...(props.preferences.appearance.palette === "ynab"
          ? []
          : [
              SettingRow(h, {
                children: [
                  SettingText(h, { label: "Match YNAB", hint: "Use YNAB's colours in wish-farm" }),
                  Button(h, {
                    label: "Use YNAB colours",
                    onPress: Message.ChosePalette({ palette: "ynab" }),
                    tone: "quiet"
                  })
                ]
              })
            ]),
        SettingRow(h, {
          children: [
            SettingText(h, { label: "Disconnect", hint: "The plan keeps what it last pulled in" }),
            Button(h, { label: "Disconnect", onPress: Message.PressedDisconnectBudget(), tone: "quiet" })
          ]
        })
      ]

const budget = (h: HtmlBuilder<Message>, props: Props): Html =>
  group(h, props, "Budget", [
    ...budgetRows(h, props),
    ...Option.match(props.ui.budgetReport, {
      onNone: () => [],
      onSome: (text) => [SettingRow(h, { children: [SettingText(h, { label: "Last refresh", hint: text })] })]
    }),
    ...(props.ui.budgetTargets.length === 0
      ? []
      : [
          SettingRow(h, {
            stacked: true,
            children: [
              SettingText(h, {
                label: "Wish Farm targets to set in YNAB",
                hint: "wish-farm doesn't change YNAB yet, so make these there"
              }),
              ...props.ui.budgetTargets.map((line) => SettingValue(h, { text: line }))
            ]
          })
        ])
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
    app: "Wish Farm",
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
      wishFarm(h, props),
      money(h, props),
      budget(h, props),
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
          Stack(h, { gap: 0, children: [wishFarm(h, props), money(h, props), budget(h, props), account(h, props)] })
        ]
      })
    ]
  })

export const view = defineView<Props, Message>(page)

export const deskView = defineView<Props, Message>(deskPage)
