import { Box } from "@mantine/core"

export interface TargetProgressBarProps {
  assigned: number
  spent: number
  target?: number | null
}

const stripePattern = (color: string) =>
  `repeating-linear-gradient(45deg, ${color} 0, ${color} 4px, transparent 4px, transparent 8px)`

export const TargetProgressBar = ({ assigned, spent, target }: TargetProgressBarProps) => {
  const scale = Math.max(target ?? 0, assigned, spent)

  if (scale === 0) {
    return (
      <Box
        w="100%"
        h={4}
        bg="var(--budget-surface-border-strong)"
        style={{ borderRadius: 2 }}
        data-testid="progress-track"
      />
    )
  }

  const solidGreen = Math.max(0, assigned - spent) / scale
  const stripedGreen = Math.min(spent, assigned) / scale
  const stripedRed = Math.max(0, spent - assigned) / scale

  return (
    <Box
      w="100%"
      h={4}
      bg="var(--budget-surface-border-strong)"
      style={{ borderRadius: 2, overflow: "hidden", display: "flex", flexDirection: "row" }}
      data-testid="progress-track"
    >
      {solidGreen > 0 && (
        <Box
          h="100%"
          data-testid="segment-solid-green"
          style={{
            width: `${solidGreen * 100}%`,
            backgroundColor: "var(--budget-success-filled)",
            flexShrink: 0
          }}
        />
      )}
      {stripedGreen > 0 && (
        <Box
          h="100%"
          data-testid="segment-striped-green"
          style={{
            width: `${stripedGreen * 100}%`,
            background: stripePattern("var(--budget-success-filled)"),
            flexShrink: 0
          }}
        />
      )}
      {stripedRed > 0 && (
        <Box
          h="100%"
          data-testid="segment-striped-red"
          style={{
            width: `${stripedRed * 100}%`,
            background: stripePattern("var(--budget-danger-filled)"),
            flexShrink: 0
          }}
        />
      )}
    </Box>
  )
}
