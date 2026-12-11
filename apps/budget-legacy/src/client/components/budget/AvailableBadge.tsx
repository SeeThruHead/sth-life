import { Group, Text } from "@mantine/core"
import { IconCheck, IconAlertTriangle, IconExclamationCircle } from "@tabler/icons-react"
import { formatDollars } from "../../lib/format"

export type FundingState = "funded" | "underfunded" | "overspent" | "zero"

export interface AvailableBadgeProps {
  amount: number
  targetMet?: boolean
  underfunded?: boolean
}

const getState = (amount: number, targetMet?: boolean, underfunded?: boolean): FundingState => {
  if (amount < 0) return "overspent"

  if (targetMet) return "funded"

  if (underfunded) return "underfunded"

  if (amount > 0) return "funded"

  return "zero"
}

const stateStyles: Record<FundingState, { bg: string; color: string }> = {
  funded: { bg: "var(--budget-success-bg)", color: "var(--budget-success-color)" },
  underfunded: { bg: "var(--budget-warning-bg)", color: "var(--budget-warning-color)" },
  overspent: { bg: "var(--budget-danger-bg)", color: "var(--budget-danger-color)" },
  zero: { bg: "var(--budget-surface-group-bg)", color: "var(--budget-surface-muted-text)" }
}

const StateIcon = ({ state }: { state: FundingState }) => {
  switch (state) {
    case "funded":
      return <IconCheck size={14} stroke={2.5} />
    case "underfunded":
      return <IconAlertTriangle size={14} stroke={2} />
    case "overspent":
      return <IconExclamationCircle size={14} stroke={2} />
    default:
      return null
  }
}

export const AvailableBadge = ({ amount, targetMet, underfunded }: AvailableBadgeProps) => {
  const state = getState(amount, targetMet, underfunded)
  const { bg, color } = stateStyles[state]

  return (
    <Group
      gap={4}
      wrap="nowrap"
      justify="flex-end"
      display="inline-flex"
      bg={bg}
      c={color}
      miw={60}
      py={2}
      px={8}
      style={{
        borderRadius: 4,
        lineHeight: 1.4
      }}
    >
      <StateIcon state={state} />
      <Text size="sm" fw={500} c="inherit">
        {formatDollars(amount)}
      </Text>
    </Group>
  )
}
