import { useState } from "react"
import { Group, Text, ActionIcon, Paper, Popover, Stack, Box, Tabs } from "@mantine/core"
import { IconChevronLeft, IconChevronRight, IconChevronDown } from "@tabler/icons-react"
import { formatDollars, formatMonth } from "../../lib/format"
import type { ReadyToAssignView, CategoryGroupView, CategoryRowView } from "../../types"

export interface BudgetHeaderProps {
  month: string
  readyToAssign: ReadyToAssignView | null
  groups: CategoryGroupView[]
  categoryRows: CategoryRowView[]
  prevCategoryRows?: CategoryRowView[]
  onMonthPrev: () => void
  onMonthNext: () => void
  onBulkAssignUnderfunded?: () => void
  onBulkResetAssigned?: () => void
  onBulkResetAvailable?: () => void
}

const fmt = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" })

const fmtSigned = (n: number) => {
  const s = fmt(Math.abs(n))

  return n >= 0 ? `+${s}` : `-${s}`
}

export const BudgetHeader = ({
  month,
  readyToAssign,
  groups,
  categoryRows,
  prevCategoryRows,
  onMonthPrev,
  onMonthNext,
  onBulkAssignUnderfunded,
  onBulkResetAssigned,
  onBulkResetAvailable
}: BudgetHeaderProps) => {
  const rta = readyToAssign?.amount ?? 0
  const pillBg = rta < 0 ? "var(--budget-rta-negative-bg)" : "var(--budget-rta-positive-bg)"

  return (
    <Paper
      id="budget-header"
      px="lg"
      py="sm"
      bd="0 0 1px 0 solid var(--budget-surface-border)"
      bg="var(--budget-header-bg)"
      pos="sticky"
      style={{ top: 0, zIndex: 10, flexShrink: 0 }}
    >
      <Group gap="lg">
        <Group gap="xs">
          <ActionIcon
            variant="outline"
            color="gray"
            radius="xl"
            size="sm"
            onClick={onMonthPrev}
            aria-label="Previous month"
          >
            <IconChevronLeft size={16} />
          </ActionIcon>
          <Group gap={4}>
            <Text size="lg" fw={700} miw={140} ta="center">
              {formatMonth(month)}
            </Text>
            <IconChevronDown size={14} color="var(--budget-surface-muted-text)" />
          </Group>
          <ActionIcon
            variant="outline"
            color="gray"
            radius="xl"
            size="sm"
            onClick={onMonthNext}
            aria-label="Next month"
          >
            <IconChevronRight size={16} />
          </ActionIcon>
        </Group>

        <Box
          display="inline-flex"
          bg={pillBg}
          c="white"
          style={{
            alignItems: "stretch",
            borderRadius: 6,
            overflow: "hidden"
          }}
        >
          <RTABreakdownPopover readyToAssign={readyToAssign} month={month}>
            <Box px="md" py={6} style={{ cursor: "pointer" }}>
              <Text size="lg" fw={700} lh={1.1}>
                {formatDollars(rta)}
              </Text>
              <Text size="xs" lh={1.3} style={{ opacity: 0.85 }}>
                Ready to Assign
              </Text>
            </Box>
          </RTABreakdownPopover>

          <AssignDropdown
            groups={groups}
            categoryRows={categoryRows}
            prevCategoryRows={prevCategoryRows}
            onBulkAssignUnderfunded={onBulkAssignUnderfunded}
            onBulkResetAssigned={onBulkResetAssigned}
            onBulkResetAvailable={onBulkResetAvailable}
          />
        </Box>
      </Group>
    </Paper>
  )
}

const RTABreakdownPopover = ({
  readyToAssign,
  month,
  children
}: {
  readyToAssign: ReadyToAssignView | null
  month: string
  children: React.ReactNode
}) => {
  const [opened, setOpened] = useState(false)
  const r = readyToAssign

  return (
    <Popover opened={opened} onChange={setOpened} position="bottom-start" shadow="lg" width={380}>
      <Popover.Target>
        <Box onClick={() => setOpened((o) => !o)}>{children}</Box>
      </Popover.Target>
      <Popover.Dropdown p="lg">
        <Text fw={700} size="lg" mb="md">
          Ready to Assign Breakdown
        </Text>

        <Group gap={4} mb={4}>
          <Box w={20} ta="center">
            <Text size="sm" fw={700} c="var(--budget-success-color)">
              +
            </Text>
          </Box>
          <Text size="sm" fw={600} c="var(--budget-success-color)">
            {fmt((r?.leftoverFromPrevious ?? 0) + (r?.inflowsThisMonth ?? 0))}
          </Text>
        </Group>
        <BreakdownRow
          label="Ready to Assign left over from last month"
          value={fmtSigned(r?.leftoverFromPrevious ?? 0)}
        />
        <BreakdownRow
          label={`Inflow: Ready to Assign transactions in ${formatMonth(month)}`}
          value={fmtSigned(r?.inflowsThisMonth ?? 0)}
        />

        <Group gap={4} mb={4} mt="sm">
          <Box w={20} ta="center">
            <Text size="sm" fw={700} c="var(--budget-danger-color)">
              −
            </Text>
          </Box>
          <Text size="sm" fw={600} c="var(--budget-danger-color)">
            {fmt(Math.abs(r?.assignedThisMonth ?? 0))}
          </Text>
        </Group>
        <BreakdownRow
          label={`Assigned in ${formatMonth(month)}`}
          value={`-${fmt(Math.abs(r?.assignedThisMonth ?? 0))}`}
        />

        <Box mt="md" pt="sm" bd="1px 0 0 0 solid var(--budget-surface-border-strong)">
          <Group justify="space-between">
            <Text fw={700}>Total Ready to Assign</Text>
            <Text fw={700} c={(r?.amount ?? 0) >= 0 ? "var(--budget-success-color)" : "var(--budget-danger-color)"}>
              = {fmtSigned(r?.amount ?? 0)}
            </Text>
          </Group>
          <Text size="xs" c="dimmed" mt={4}>
            Give these dollars a job by assigning them to categories!
          </Text>
        </Box>
      </Popover.Dropdown>
    </Popover>
  )
}

const BreakdownRow = ({ label, value }: { label: string; value: string }) => (
  <Group justify="space-between" pl={24} mb={2}>
    <Text size="xs" c="dimmed">
      {label}
    </Text>
    <Text size="xs">{value}</Text>
  </Group>
)

const AssignDropdown = ({
  groups,
  categoryRows,
  prevCategoryRows,
  onBulkAssignUnderfunded,
  onBulkResetAssigned,
  onBulkResetAvailable
}: {
  groups: CategoryGroupView[]
  categoryRows: CategoryRowView[]
  prevCategoryRows?: CategoryRowView[]
  onBulkAssignUnderfunded?: () => void
  onBulkResetAssigned?: () => void
  onBulkResetAvailable?: () => void
}) => {
  const [opened, setOpened] = useState(false)

  const allCatNames = groups.flatMap((g) => g.categories.map((c) => c.name))

  const totalUnderfunded = groups.reduce((sum, g) => {
    return (
      sum +
      g.categories.reduce((catSum, cat) => {
        if (!cat.target || cat.target.targetAmount <= 0) return catSum
        const row = categoryRows.find((r) => r.category === cat.name)
        const assigned = row?.budgeted ?? 0
        const needed = cat.target.targetAmount - assigned

        return catSum + Math.max(0, needed)
      }, 0)
    )
  }, 0)

  const totalAssignedLastMonth = (prevCategoryRows ?? [])
    .filter((r) => allCatNames.includes(r.category))
    .reduce((sum, r) => sum + r.budgeted, 0)

  const totalSpentLastMonth = (prevCategoryRows ?? [])
    .filter((r) => allCatNames.includes(r.category))
    .reduce((sum, r) => sum + Math.abs(r.activity), 0)

  const totalAssigned = categoryRows.reduce((sum, r) => sum + r.budgeted, 0)
  const totalAvailable = categoryRows.reduce((sum, r) => sum + r.balance, 0)

  return (
    <Popover opened={opened} onChange={setOpened} position="bottom-end" shadow="lg" width={300}>
      <Popover.Target>
        <Box
          px={12}
          py={6}
          display="flex"
          style={{
            cursor: "pointer",
            alignItems: "center",
            gap: 4,
            borderLeft: "1px solid rgba(255,255,255,0.25)"
          }}
          onClick={() => setOpened((o) => !o)}
        >
          <Text size="sm" fw={600}>
            Assign
          </Text>
          <IconChevronDown size={12} />
        </Box>
      </Popover.Target>
      <Popover.Dropdown p={0}>
        <Tabs defaultValue="auto">
          <Tabs.List>
            <Tabs.Tab value="auto">⚡ Auto</Tabs.Tab>
            <Tabs.Tab value="manually">Manually</Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="auto" p="sm">
            <Stack gap={4}>
              <AssignOptionRow
                label="Underfunded"
                amount={totalUnderfunded}
                onClick={() => {
                  onBulkAssignUnderfunded?.()
                  setOpened(false)
                }}
                disabled={totalUnderfunded === 0}
              />
              <AssignOptionRow label="Assigned Last Month" amount={totalAssignedLastMonth} disabled />
              <AssignOptionRow label="Spent Last Month" amount={totalSpentLastMonth} disabled />
              <Box my={4} bd="1px 0 0 0 solid var(--budget-surface-border)" />
              <AssignOptionRow
                label="Reset Assigned Amounts"
                amount={0}
                onClick={() => {
                  onBulkResetAssigned?.()
                  setOpened(false)
                }}
                disabled={totalAssigned === 0}
              />
              <AssignOptionRow
                label="Reset Available Amounts"
                amount={0}
                onClick={() => {
                  onBulkResetAvailable?.()
                  setOpened(false)
                }}
                disabled={totalAvailable === 0}
              />
            </Stack>
          </Tabs.Panel>
          <Tabs.Panel value="manually" p="sm">
            <Text size="xs" c="dimmed" fs="italic">
              Coming soon
            </Text>
          </Tabs.Panel>
        </Tabs>
      </Popover.Dropdown>
    </Popover>
  )
}

const AssignOptionRow = ({
  label,
  amount,
  disabled,
  onClick
}: {
  label: string
  amount: number
  disabled?: boolean
  onClick?: () => void
}) => (
  <Group
    justify="space-between"
    px="xs"
    py={4}
    bg="transparent"
    style={{
      borderRadius: 4,
      cursor: disabled ? "default" : "pointer",
      opacity: disabled ? 0.5 : 1,
      transition: "background-color 0.1s"
    }}
    onClick={disabled ? undefined : onClick}
    onMouseEnter={(e) => {
      if (!disabled) e.currentTarget.style.backgroundColor = "var(--budget-surface-hover)"
    }}
    onMouseLeave={(e) => {
      e.currentTarget.style.backgroundColor = "transparent"
    }}
  >
    <Text size="xs" c={!disabled ? "brand" : undefined}>
      {label}
    </Text>
    <Text size="xs" fw={500}>
      {fmt(amount)}
    </Text>
  </Group>
)
