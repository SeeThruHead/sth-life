import { Tooltip, Box } from "@mantine/core"
import { IconCircleCheck, IconLock, IconCircle } from "@tabler/icons-react"

export interface ClearedIconProps {
  status: string
  onClick?: () => void
}

export const ClearedIcon = ({ status, onClick }: ClearedIconProps) => {
  const style = onClick ? { cursor: "pointer" } : undefined

  if (status === "reconciled") {
    return (
      <Tooltip label="Reconciled">
        <Box style={style} onClick={onClick}>
          <IconLock size={14} color="var(--budget-info-filled)" />
        </Box>
      </Tooltip>
    )
  }

  if (status === "cleared") {
    return (
      <Tooltip label="Click to unclear">
        <Box style={style} onClick={onClick}>
          <IconCircleCheck size={14} color="var(--budget-success-filled)" />
        </Box>
      </Tooltip>
    )
  }

  return (
    <Tooltip label="Click to clear">
      <Box style={style} onClick={onClick}>
        <IconCircle size={14} color="var(--budget-surface-muted-text)" />
      </Box>
    </Tooltip>
  )
}
