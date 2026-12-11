import { Text } from "@mantine/core"
import { formatDollars } from "../../lib/format"

export interface BudgetStatusTextProps {
  spent: number
  available: number
  assigned: number
  targetAmount: number | null
  targetDate: string | null
}

const formatTargetDate = (iso: string): string => {
  const date = new Date(iso)

  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })
}

export const BudgetStatusText = ({ spent, available, assigned, targetAmount, targetDate }: BudgetStatusTextProps) => {
  // Overspent: always show regardless of target
  if (available < 0 && spent > assigned) {
    return (
      <Text
        ta="right"
        fz="xs"
        c="var(--budget-danger-color)"
        style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}
      >
        Overspent {formatDollars(spent)} of {formatDollars(assigned)}
      </Text>
    )
  }

  if (targetAmount == null) return null

  // Underfunded: available < 0
  if (available < 0) {
    const needed = Math.abs(available)
    const dateStr = targetDate ? ` by ${formatTargetDate(targetDate)}` : ""

    return (
      <Text
        ta="right"
        fz="xs"
        c="var(--budget-warning-color)"
        style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}
      >
        {formatDollars(needed)} more needed{dateStr}
      </Text>
    )
  }

  // Fully funded cases
  if (spent >= targetAmount) {
    return (
      <Text
        ta="right"
        fz="xs"
        c="dimmed"
        style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}
      >
        Fully Spent
      </Text>
    )
  }

  if (spent > 0) {
    return (
      <Text
        ta="right"
        fz="xs"
        c="dimmed"
        style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}
      >
        Spent {formatDollars(spent)} of {formatDollars(targetAmount)}
      </Text>
    )
  }

  // spent === 0
  return (
    <Text ta="right" fz="xs" c="dimmed" style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
      Funded
    </Text>
  )
}
