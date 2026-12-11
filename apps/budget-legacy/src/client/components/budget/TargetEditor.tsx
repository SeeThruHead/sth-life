import { useState } from "react"
import { Box, Text, SegmentedControl, Select, Button, Group, NumberInput } from "@mantine/core"
import { DatePickerInput } from "@mantine/dates"
import { IconTrash } from "@tabler/icons-react"
import type { TargetType, NextPeriodBehavior, CustomBehavior, TargetData } from "../../types"

export interface TargetEditorProps {
  initial?: TargetData | null
  onSave: (data: TargetData) => void
  onCancel: () => void
  onDelete?: () => void
}

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
const DAY_OF_WEEK_OPTIONS = DAY_NAMES.map((name, i) => ({ value: String(i), label: name }))

const DAY_OF_MONTH_OPTIONS = [
  { value: "0", label: "Last Day of Month" },
  ...Array.from({ length: 31 }, (_, i) => ({
    value: String(i + 1),
    label: `${i + 1}${ordinalSuffix(i + 1)}`
  }))
]

function ordinalSuffix(n: number): string {
  const s = ["th", "st", "nd", "rd"]
  const v = n % 100

  return s[(v - 20) % 10] ?? s[v] ?? "th"
}

const formatDollars = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" })

export const TargetEditor = ({ initial, onSave, onCancel, onDelete }: TargetEditorProps) => {
  const [type, setType] = useState<TargetType>(initial?.type ?? "monthly")
  const [amount, setAmount] = useState<number>(initial?.amount ?? 0)
  const [dayOfWeek, setDayOfWeek] = useState<number>(initial?.type === "weekly" ? initial.dayOfWeek : 6)
  const [dayOfMonth, setDayOfMonth] = useState<number>(initial?.type === "monthly" ? initial.dayOfMonth : 0)
  const [targetDate, setTargetDate] = useState<Date | null>(initial?.type === "yearly" ? initial.targetDate : null)

  const [nextPeriodBehavior, setNextPeriodBehavior] = useState<NextPeriodBehavior>(
    initial && initial.type !== "custom" ? initial.nextPeriodBehavior : "set_aside"
  )

  const [customBehavior, setCustomBehavior] = useState<CustomBehavior>(
    initial?.type === "custom" ? initial.customBehavior : "set_aside"
  )

  const handleSave = () => {
    switch (type) {
      case "weekly":
        return onSave({ type: "weekly", amount, dayOfWeek, nextPeriodBehavior })
      case "monthly":
        return onSave({ type: "monthly", amount, dayOfMonth, nextPeriodBehavior })
      case "yearly":
        if (!targetDate) return

        return onSave({ type: "yearly", amount, targetDate, nextPeriodBehavior })
      case "custom":
        return onSave({ type: "custom", amount, customBehavior })
    }
  }

  const weeklyBehaviorData = [
    { value: "set_aside", label: `Set aside another ${formatDollars(amount)}/week` },
    { value: "refill", label: `Refill up to ${formatDollars(amount)}/week` }
  ]

  const monthlyBehaviorData = [
    { value: "set_aside", label: `Set aside another ${formatDollars(amount)}` },
    { value: "refill", label: `Refill up to ${formatDollars(amount)}` }
  ]

  const yearlyBehaviorData = [
    { value: "set_aside", label: `Set aside another ${formatDollars(amount)}` },
    { value: "refill", label: `Refill up to ${formatDollars(amount)}` }
  ]

  const customBehaviorData = [
    { value: "set_aside", label: `Set aside ${formatDollars(amount)}` },
    { value: "refill", label: `Fill up to ${formatDollars(amount)}` },
    { value: "balance", label: `Have a balance of ${formatDollars(amount)}` }
  ]

  return (
    <Box>
      <SegmentedControl
        fullWidth
        value={type}
        onChange={(v) => setType(v as TargetType)}
        data={[
          { value: "weekly", label: "Weekly" },
          { value: "monthly", label: "Monthly" },
          { value: "yearly", label: "Yearly" },
          { value: "custom", label: "Custom" }
        ]}
        mb="md"
      />

      {type === "weekly" && (
        <>
          <Text size="sm" fw={500} mb={4}>
            I need
          </Text>
          <NumberInput
            value={amount}
            onChange={(v) => setAmount(typeof v === "number" ? v : 0)}
            prefix="$"
            decimalScale={2}
            fixedDecimalScale
            min={0}
            mb="sm"
            aria-label="Target amount"
          />
          <Text size="sm" fw={500} mb={4}>
            Every
          </Text>
          <Select
            value={String(dayOfWeek)}
            onChange={(v) => v && setDayOfWeek(Number(v))}
            data={DAY_OF_WEEK_OPTIONS}
            mb="sm"
            aria-label="Day of week"
          />
          <Text size="sm" fw={500} mb={4}>
            Next month I want to
          </Text>
          <Select
            value={nextPeriodBehavior}
            onChange={(v) => v && setNextPeriodBehavior(v as NextPeriodBehavior)}
            data={weeklyBehaviorData}
            mb="sm"
            aria-label="Next month behavior"
          />
        </>
      )}

      {type === "monthly" && (
        <>
          <Text size="sm" fw={500} mb={4}>
            I need
          </Text>
          <NumberInput
            value={amount}
            onChange={(v) => setAmount(typeof v === "number" ? v : 0)}
            prefix="$"
            decimalScale={2}
            fixedDecimalScale
            min={0}
            mb="sm"
            aria-label="Target amount"
          />
          <Text size="sm" fw={500} mb={4}>
            By
          </Text>
          <Select
            value={String(dayOfMonth)}
            onChange={(v) => v && setDayOfMonth(Number(v))}
            data={DAY_OF_MONTH_OPTIONS}
            mb="sm"
            aria-label="Day of month"
          />
          <Text size="sm" fw={500} mb={4}>
            Next month I want to
          </Text>
          <Select
            value={nextPeriodBehavior}
            onChange={(v) => v && setNextPeriodBehavior(v as NextPeriodBehavior)}
            data={monthlyBehaviorData}
            mb="sm"
            aria-label="Next month behavior"
          />
        </>
      )}

      {type === "yearly" && (
        <>
          <Text size="sm" fw={500} mb={4}>
            I need
          </Text>
          <NumberInput
            value={amount}
            onChange={(v) => setAmount(typeof v === "number" ? v : 0)}
            prefix="$"
            decimalScale={2}
            fixedDecimalScale
            min={0}
            mb="sm"
            aria-label="Target amount"
          />
          <Text size="sm" fw={500} mb={4}>
            By
          </Text>
          <DatePickerInput
            value={targetDate}
            onChange={setTargetDate}
            valueFormat="YYYY-MM-DD"
            placeholder="Select date"
            mb="sm"
            popoverProps={{ withinPortal: true }}
            aria-label="Target date"
          />
          <Text size="sm" fw={500} mb={4}>
            Next year I want to
          </Text>
          <Select
            value={nextPeriodBehavior}
            onChange={(v) => v && setNextPeriodBehavior(v as NextPeriodBehavior)}
            data={yearlyBehaviorData}
            mb="sm"
            aria-label="Next year behavior"
          />
        </>
      )}

      {type === "custom" && (
        <>
          <Text size="sm" fw={500} mb={4}>
            Amount
          </Text>
          <NumberInput
            value={amount}
            onChange={(v) => setAmount(typeof v === "number" ? v : 0)}
            prefix="$"
            decimalScale={2}
            fixedDecimalScale
            min={0}
            mb="sm"
            aria-label="Target amount"
          />
          <Text size="sm" fw={500} mb={4}>
            I want to
          </Text>
          <Select
            value={customBehavior}
            onChange={(v) => v && setCustomBehavior(v as CustomBehavior)}
            data={customBehaviorData}
            mb="sm"
            aria-label="Custom behavior"
          />
        </>
      )}

      <Group justify="space-between" mt="md">
        <div>
          {onDelete && (
            <Button variant="danger-subtle" size="compact-sm" leftSection={<IconTrash size={14} />} onClick={onDelete}>
              Delete
            </Button>
          )}
        </div>
        <Group gap="sm">
          <Button variant="subtle" color="gray" size="compact-sm" onClick={onCancel}>
            Cancel
          </Button>
          <Button variant="primary" size="compact-sm" onClick={handleSave}>
            Save Target
          </Button>
        </Group>
      </Group>
    </Box>
  )
}
