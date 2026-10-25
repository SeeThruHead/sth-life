import { Box, Text } from "@mantine/core"
import { IconAlertTriangle } from "@tabler/icons-react"

export const NeedsCategoryPill = () => (
  <Box
    component="span"
    display="inline-flex"
    bg="var(--budget-warning-bg)"
    c="var(--budget-warning-color)"
    p="2px 8px"
    style={{ alignItems: "center", gap: 4, borderRadius: 4 }}
  >
    <IconAlertTriangle size={14} />
    <Text size="sm" fw={500} component="span">
      Needs a Category
    </Text>
  </Box>
)
