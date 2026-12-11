import type { Html, HtmlBuilder } from "foldkit/html"
import type { State, Summary } from "../../AdminBackup.ts"
import { Button } from "../controls/Button.ts"
import { DownloadLink } from "../controls/DownloadLink.ts"
import { SettingControls, SettingRow, SettingText, SettingValue } from "./SettingRow.ts"

export type AdminBackupProps<M> = {
  readonly app: string
  readonly state: State
  readonly backUp: M
  readonly restore: M
  readonly confirm: M
  readonly cancel: M
}

const plural = (count: number, one: string, many: string) =>
  `${count.toLocaleString("en-CA")} ${count === 1 ? one : many}`

const contents = (summary: Summary) =>
  `${plural(summary.tables, "table", "tables")} and ${plural(summary.rows, "row", "rows")}`

const backUpControl = <M>(h: HtmlBuilder<M>, props: AdminBackupProps<M>): Html => {
  if (props.state._tag === "Ready")
    return DownloadLink(h, { label: "Save file", href: props.state.href, fileName: props.state.fileName })

  if (props.state._tag === "Preparing") return SettingValue(h, { text: "Preparing…" })

  return Button(h, { label: "Back up now", onPress: props.backUp, tone: "quiet" })
}

const restoreHint = <M>(props: AdminBackupProps<M>): string => {
  const state = props.state

  if (state._tag === "Confirming")
    return `This backup has ${contents(state.summary)}. Restoring replaces everything in ${props.app}, for everyone, and signs everyone out. Restore it?`

  if (state._tag === "Checking") return "Reading the file…"

  if (state._tag === "Restoring") return "Restoring…"

  if (state._tag === "Restored") return `Restored. ${props.app} is restarting; this page reloads in a moment.`

  if (state._tag === "Failed") return state.reason

  return `Replace everything in ${props.app} with a backup`
}

const restoreControls = <M>(h: HtmlBuilder<M>, props: AdminBackupProps<M>): ReadonlyArray<Html> => {
  if (props.state._tag === "Confirming")
    return [
      Button(h, { label: "Restore", onPress: props.confirm, tone: "danger" }),
      Button(h, { label: "Cancel", onPress: props.cancel, tone: "quiet" })
    ]

  if (["Checking", "Restoring", "Restored"].includes(props.state._tag)) return []

  return [Button(h, { label: "Choose file", onPress: props.restore, tone: "quiet" })]
}

export const AdminBackupRows = <M>(h: HtmlBuilder<M>, props: AdminBackupProps<M>): ReadonlyArray<Html> =>
  props.state._tag === "Hidden"
    ? []
    : [
        SettingRow(h, {
          first: true,
          children: [
            SettingText(h, {
              label: "Back up now",
              hint: `Everything in ${props.app}, every user and their sign-ins, as one file. Keep it as safe as a password.`
            }),
            backUpControl(h, props)
          ]
        }),
        SettingRow(h, {
          children: [
            SettingText(h, { label: "Restore", hint: restoreHint(props) }),
            SettingControls(h, { children: restoreControls(h, props) })
          ]
        })
      ]
