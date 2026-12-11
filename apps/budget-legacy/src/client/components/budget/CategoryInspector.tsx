import { useState, type ReactNode } from "react"
import { Box, Text, Group, Stack, Badge, Button, Collapse, UnstyledButton, Textarea, CloseButton } from "@mantine/core"
import { IconTarget, IconBolt, IconChevronDown, IconChevronRight, IconNotes } from "@tabler/icons-react"
import type { CategoryView, MonthlyBudgetView, CategoryRowView } from "../../types"
import type { TargetData } from "../../types"
import { TargetEditor } from "./TargetEditor"
import { formatDollars } from "../../lib/format"

const fmt = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" })

const SectionDivider = () => <Box bd="0 0 1px 0 solid var(--budget-surface-border)" mx={-16} />

const InspectorSection = ({
  icon,
  title,
  action,
  children,
  defaultOpen = true
}: {
  icon?: ReactNode
  title: string
  action?: ReactNode
  children: ReactNode
  defaultOpen?: boolean
}) => {
  const [open, setOpen] = useState(defaultOpen)

  return (
    <Box px="md" py="sm">
      <Group justify="space-between" mb={open ? "xs" : 0}>
        <UnstyledButton onClick={() => setOpen((o) => !o)}>
          <Group gap={6}>
            {open ? <IconChevronDown size={14} /> : <IconChevronRight size={14} />}
            {icon}
            <Text size="sm" fw={600}>
              {title}
            </Text>
          </Group>
        </UnstyledButton>
        {action}
      </Group>
      <Collapse in={open}>{children}</Collapse>
    </Box>
  )
}

const InfoRow = ({ label, value, bold, color }: { label: string; value: string; bold?: boolean; color?: string }) => (
  <Group justify="space-between">
    <Text size="xs" c="dimmed">
      {label}
    </Text>
    <Text size="xs" fw={bold ? 600 : 500} c={color}>
      {value}
    </Text>
  </Group>
)

const ActionRow = ({ label, onClick }: { label: string; onClick?: () => void }) => (
  <Group
    justify="space-between"
    py={4}
    style={{
      borderRadius: 4,
      cursor: onClick ? "pointer" : "default",
      opacity: onClick ? 1 : 0.5
    }}
    onClick={onClick}
    onMouseEnter={(e) => {
      if (onClick) e.currentTarget.style.backgroundColor = "var(--budget-surface-hover)"
    }}
    onMouseLeave={(e) => {
      e.currentTarget.style.backgroundColor = "transparent"
    }}
  >
    <Text size="xs" c={onClick ? "brand" : undefined}>
      {label}
    </Text>
  </Group>
)

const QuickAssignRow = ({
  label,
  amount,
  onClick,
  disabled
}: {
  label: string
  amount: number
  onClick?: () => void
  disabled?: boolean
}) => (
  <Group
    justify="space-between"
    py={4}
    style={{
      borderRadius: 4,
      cursor: disabled ? "default" : "pointer",
      opacity: disabled ? 0.5 : 1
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
      {amount !== 0 ? fmt(amount) : ""}
    </Text>
  </Group>
)

const targetViewToData = (t: CategoryView["target"]): TargetData | null => {
  if (!t) return null
  const amount = t.targetAmount

  switch (t.type) {
    case "weekly":
      return {
        type: "weekly",
        amount,
        dayOfWeek: t.dayOfWeek ?? 6,
        nextPeriodBehavior: t.nextPeriodBehavior ?? "set_aside"
      }
    case "monthly":
      return {
        type: "monthly",
        amount,
        dayOfMonth: t.dayOfMonth ?? 0,
        nextPeriodBehavior: t.nextPeriodBehavior ?? "set_aside"
      }
    case "yearly":
      return {
        type: "yearly",
        amount,
        targetDate: t.targetDate ? new Date(t.targetDate) : new Date(),
        nextPeriodBehavior: t.nextPeriodBehavior ?? "set_aside"
      }
    case "custom":
      return { type: "custom", amount, customBehavior: t.customBehavior ?? "set_aside" }
    default:
      return null
  }
}

const TargetSection = ({
  category,
  assigned,
  onSaveTarget,
  onDeleteTarget
}: {
  category: CategoryView
  assigned: number
  onSaveTarget: (category: string, data: TargetData) => Promise<void>
  onDeleteTarget: (category: string, targetId: string) => Promise<void>
}) => {
  const [showForm, setShowForm] = useState(false)

  const targetNeeded = category.target?.targetAmount ?? 0
  const progress = targetNeeded > 0 ? Math.min(1, assigned / targetNeeded) : 0
  const progressColor = progress >= 1 ? "green" : progress > 0.5 ? "yellow" : "red"
  const underfunded = Math.max(0, targetNeeded - assigned)

  const targetLabel = category.target
    ? category.target.type === "weekly"
      ? "Weekly"
      : category.target.type === "monthly"
        ? "Monthly"
        : category.target.type === "yearly"
          ? "Yearly"
          : "Custom"
    : ""

  const handleSave = async (data: TargetData) => {
    await onSaveTarget(category.name, data)
    setShowForm(false)
  }

  const handleDelete = async () => {
    if (!category.target) return
    await onDeleteTarget(category.name, category.target.id)
    setShowForm(false)
  }

  return (
    <InspectorSection
      icon={<IconTarget size={16} />}
      title="Target"
      action={
        !showForm ? (
          <Button size="xs" variant="subtle" onClick={() => setShowForm(true)}>
            {category.target ? "Edit" : "Create Target"}
          </Button>
        ) : undefined
      }
    >
      {category.target && !showForm && (
        <Stack gap="xs">
          <InfoRow label={`${targetLabel} Target`} value={fmt(targetNeeded)} />
          <Box h={6} bg="var(--budget-surface-border)" style={{ borderRadius: 3, overflow: "hidden" }}>
            <Box
              h="100%"
              w={`${progress * 100}%`}
              bg={
                progressColor === "green"
                  ? "var(--budget-success-filled)"
                  : progressColor === "yellow"
                    ? "var(--budget-warning-filled)"
                    : "var(--budget-danger-filled)"
              }
              style={{ borderRadius: 3, transition: "width 0.3s" }}
            />
          </Box>
          <InfoRow label="Funded" value={`${fmt(assigned)} of ${fmt(targetNeeded)}`} />
          {underfunded > 0 && (
            <InfoRow label="Still Needed" value={fmt(underfunded)} bold color="var(--budget-danger-color)" />
          )}
        </Stack>
      )}

      {!category.target && !showForm && (
        <Text size="xs" c="dimmed">
          No target set.
        </Text>
      )}

      {showForm && (
        <TargetEditor
          initial={targetViewToData(category.target)}
          onSave={handleSave}
          onCancel={() => setShowForm(false)}
          onDelete={category.target ? handleDelete : undefined}
        />
      )}
    </InspectorSection>
  )
}

interface AutoAssignProps {
  totalUnderfunded: number
  totalPrevAssigned: number
  totalPrevSpent: number
  totalAssigned: number
  totalAvailable: number
  onUnderfunded: () => Promise<void>
  onAssignedLastMonth: () => Promise<void>
  onSpentLastMonth: () => Promise<void>
  onResetAssigned: () => Promise<void>
  onResetAvailable: () => Promise<void>
}

const AutoAssignSection = (p: AutoAssignProps) => (
  <InspectorSection icon={<IconBolt size={16} />} title="Auto-Assign">
    <Stack gap={2}>
      <QuickAssignRow
        label="Underfunded"
        amount={p.totalUnderfunded}
        onClick={p.onUnderfunded}
        disabled={p.totalUnderfunded === 0}
      />
      <QuickAssignRow
        label="Assigned Last Month"
        amount={p.totalPrevAssigned}
        onClick={p.onAssignedLastMonth}
        disabled={p.totalPrevAssigned === 0}
      />
      <QuickAssignRow
        label="Spent Last Month"
        amount={p.totalPrevSpent}
        onClick={p.onSpentLastMonth}
        disabled={p.totalPrevSpent === 0}
      />
      <Box my={4} bd="1px 0 0 0 solid var(--budget-surface-border)" />
      <QuickAssignRow
        label="Reset Assigned to $0"
        amount={0}
        onClick={p.onResetAssigned}
        disabled={p.totalAssigned === 0}
      />
      <QuickAssignRow
        label="Reset Available to $0"
        amount={0}
        onClick={p.onResetAvailable}
        disabled={p.totalAvailable === 0}
      />
    </Stack>
  </InspectorSection>
)

export interface CategoryInspectorProps {
  categories: Array<CategoryView>
  catRows: CategoryRowView[]
  prevCatRows: CategoryRowView[]
  allocations: MonthlyBudgetView[]
  month: string
  onClose: () => void
  onSaveTarget: (category: string, data: TargetData) => Promise<void>
  onDeleteTarget: (category: string, targetId: string) => Promise<void>
  onAssignCategory: (category: string, month: string, dollars: number) => Promise<void>
  // Monthly summary props (shown when nothing selected)
  monthlyTotalBudgeted?: number
  monthlyTotalActivity?: number
  monthlyTotalAvailable?: number
  // Global auto-assign callbacks (shown when nothing selected)
  onAutoAssignUnderfunded?: () => void
  onAutoAssignLastMonth?: () => void
  onAutoAssignSpentLastMonth?: () => void
  onAutoAssignAverage?: () => void
  // Global reset callbacks (shown when nothing selected)
  onResetAvailable?: () => void
  onResetAssigned?: () => void
}

export const CategoryInspector = ({
  categories,
  catRows,
  prevCatRows,
  month,
  onClose,
  onSaveTarget,
  onDeleteTarget,
  onAssignCategory,
  monthlyTotalBudgeted,
  monthlyTotalActivity,
  monthlyTotalAvailable,
  onAutoAssignUnderfunded,
  onAutoAssignLastMonth,
  onAutoAssignSpentLastMonth,
  onAutoAssignAverage,
  onResetAvailable,
  onResetAssigned
}: CategoryInspectorProps) => {
  if (categories.length === 0) {
    return (
      <Box
        id="category-inspector"
        h="100%"
        bg="var(--budget-header-bg)"
        style={{
          borderLeft: "1px solid var(--budget-surface-border)",
          overflow: "auto"
        }}
      >
        <Box px="md" py="sm" bd="0 0 1px 0 solid var(--budget-surface-border)">
          <Text size="lg" fw={700}>
            Monthly Summary
          </Text>
        </Box>

        <Box px="md" py="sm">
          <Stack gap={4}>
            <InfoRow label="Total Budgeted" value={formatDollars(monthlyTotalBudgeted ?? 0)} />
            <InfoRow
              label="Total Activity"
              value={formatDollars(monthlyTotalActivity ?? 0)}
              color={(monthlyTotalActivity ?? 0) < 0 ? "var(--budget-danger-color)" : undefined}
            />
            <Group justify="space-between">
              <Text size="sm" fw={600}>
                Total Available
              </Text>
              <Badge
                size="lg"
                variant="light"
                color={(monthlyTotalAvailable ?? 0) > 0 ? "green" : (monthlyTotalAvailable ?? 0) < 0 ? "red" : "gray"}
              >
                {formatDollars(monthlyTotalAvailable ?? 0)}
              </Badge>
            </Group>
          </Stack>
        </Box>

        <SectionDivider />

        <InspectorSection icon={<IconBolt size={16} />} title="Auto-Assign">
          <Stack gap={2}>
            <ActionRow label="Underfunded" onClick={onAutoAssignUnderfunded} />
            <ActionRow label="Assigned Last Month" onClick={onAutoAssignLastMonth} />
            <ActionRow label="Spent Last Month" onClick={onAutoAssignSpentLastMonth} />
            <ActionRow label="Average Assigned" onClick={onAutoAssignAverage} />
          </Stack>
        </InspectorSection>

        <SectionDivider />

        <Box px="md" py="sm">
          <Text size="sm" fw={600} mb="xs">
            Actions
          </Text>
          <Stack gap={2}>
            <ActionRow label="Reset Available Amounts" onClick={onResetAvailable} />
            <ActionRow label="Reset Assigned Amounts" onClick={onResetAssigned} />
          </Stack>
        </Box>
      </Box>
    )
  }

  const isSingle = categories.length === 1
  const category = isSingle ? categories[0] : null

  const totalAssigned = catRows.reduce((s, r) => s + r.budgeted, 0)
  const totalActivity = catRows.reduce((s, r) => s + r.activity, 0)
  const totalAvailable = catRows.reduce((s, r) => s + r.balance, 0)
  const totalPrevAssigned = prevCatRows.reduce((s, r) => s + r.budgeted, 0)
  const totalPrevSpent = prevCatRows.reduce((s, r) => s + Math.abs(r.activity), 0)

  const underfundedEntries = categories
    .map((cat) => {
      const row = catRows.find((r) => r.category === cat.name)

      if (!cat.target || cat.target.targetAmount <= 0) return null
      const assigned = row?.budgeted ?? 0
      const needed = cat.target.targetAmount - assigned

      return needed > 0 ? { category: cat.name, needed, targetAmount: cat.target.targetAmount } : null
    })
    .filter(Boolean) as Array<{ category: string; needed: number; targetAmount: number }>

  const totalUnderfunded = underfundedEntries.reduce((s, e) => s + e.needed, 0)

  const bulkAssign = async (getAmount: (cat: CategoryView, prev?: CategoryRowView) => number | null) => {
    for (const cat of categories) {
      const prev = prevCatRows.find((r) => r.category === cat.name)
      const amount = getAmount(cat, prev)

      if (amount !== null) {
        await onAssignCategory(cat.name, month, amount)
      }
    }
  }

  return (
    <Box
      id="category-inspector"
      h="100%"
      bg="var(--budget-header-bg)"
      style={{
        borderLeft: "1px solid var(--budget-surface-border)",
        overflow: "auto"
      }}
    >
      <Box px="md" py="sm" bd="0 0 1px 0 solid var(--budget-surface-border)">
        <Group justify="space-between" align="flex-start">
          <Box miw={0} style={{ flex: 1 }}>
            {category ? (
              <>
                <Text size="lg" fw={700}>
                  {category.name}
                </Text>
                <Text size="xs" c="dimmed">
                  {category.group}
                </Text>
              </>
            ) : (
              <>
                <Text size="lg" fw={700}>
                  {categories.length} Categories Selected
                </Text>
                <Text size="xs" c="dimmed" lineClamp={1}>
                  {categories.map((c) => c.name).join(", ")}
                </Text>
              </>
            )}
          </Box>
          <CloseButton onClick={onClose} />
        </Group>
      </Box>

      <Box px="md" py="sm">
        <Stack gap={4}>
          <InfoRow label="Assigned" value={fmt(totalAssigned)} />
          <InfoRow
            label="Activity"
            value={fmt(totalActivity)}
            color={totalActivity < 0 ? "var(--budget-danger-color)" : undefined}
          />
          <Group justify="space-between">
            <Text size="sm" fw={600}>
              Available
            </Text>
            <Badge size="lg" variant="light" color={totalAvailable > 0 ? "green" : totalAvailable < 0 ? "red" : "gray"}>
              {fmt(totalAvailable)}
            </Badge>
          </Group>
        </Stack>
      </Box>

      <SectionDivider />

      {category && (
        <>
          <TargetSection
            category={category}
            assigned={catRows[0]?.budgeted ?? 0}
            onSaveTarget={onSaveTarget}
            onDeleteTarget={onDeleteTarget}
          />
          <SectionDivider />
        </>
      )}

      <AutoAssignSection
        totalUnderfunded={totalUnderfunded}
        totalPrevAssigned={totalPrevAssigned}
        totalPrevSpent={totalPrevSpent}
        totalAssigned={totalAssigned}
        totalAvailable={totalAvailable}
        onUnderfunded={async () => {
          for (const e of underfundedEntries) {
            await onAssignCategory(e.category, month, e.targetAmount)
          }
        }}
        onAssignedLastMonth={() => bulkAssign((_cat, prev) => (prev && prev.budgeted !== 0 ? prev.budgeted : null))}
        onSpentLastMonth={() =>
          bulkAssign((_cat, prev) => (prev && prev.activity !== 0 ? Math.abs(prev.activity) : null))
        }
        onResetAssigned={async () => {
          for (const row of catRows) {
            if (row.budgeted !== 0) {
              await onAssignCategory(row.category, month, 0)
            }
          }
        }}
        onResetAvailable={async () => {
          for (const row of catRows) {
            if (row.balance !== 0) {
              await onAssignCategory(row.category, month, row.budgeted - row.balance)
            }
          }
        }}
      />

      {category && (
        <>
          <SectionDivider />
          <InspectorSection icon={<IconNotes size={16} />} title="Notes" defaultOpen={false}>
            <Textarea placeholder="Enter a note..." size="xs" minRows={2} autosize />
          </InspectorSection>
        </>
      )}
    </Box>
  )
}
