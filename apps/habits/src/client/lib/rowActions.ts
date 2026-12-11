export type RowAction = "PutOff" | "TakeBackPutOff" | "MarkDone" | "Undo" | "RecordSlip" | "TakeBackSlip" | "OpenHabit"

export type RowState = {
  readonly avoid: boolean
  readonly count: boolean
  readonly done: boolean
  readonly deferred: boolean
  readonly value: number
  readonly isToday: boolean
}

const avoided = (row: RowState): ReadonlyArray<RowAction> => [
  row.value > 0 ? "TakeBackSlip" : "RecordSlip",
  "OpenHabit"
]

const putting = (row: RowState): ReadonlyArray<RowAction> => {
  if (!row.isToday) return []

  if (row.deferred) return ["TakeBackPutOff"]

  return row.done ? [] : ["PutOff"]
}

export const actionsFor = (row: RowState): ReadonlyArray<RowAction> => {
  if (row.avoid) return avoided(row)

  return [
    ...putting(row),
    ...(row.done ? [] : (["MarkDone"] as const)),
    ...(row.value > 0 ? (["Undo"] as const) : []),
    "OpenHabit"
  ]
}

export const labelOf = (action: RowAction, row: RowState): string => {
  if (action === "PutOff") return "Put off to later this week"

  if (action === "TakeBackPutOff") return "Take back putting it off"

  if (action === "MarkDone") return row.count ? "Add one" : "Mark done"

  if (action === "Undo") return row.count ? "Take one back" : row.isToday ? "Undo today's tap" : "Undo that day's tap"

  if (action === "RecordSlip") return "Record a slip"

  if (action === "TakeBackSlip") return "Take back the slip"

  return "Open habit"
}
