import { DatePickerInput } from "@mantine/dates"
import type { DatePickerInputProps } from "@mantine/dates"
import { useCallback, useMemo } from "react"

export interface DateRangePickerProps {
  value: [string | null, string | null]
  onChange: (value: [string | null, string | null]) => void
  placeholder?: string
  clearable?: boolean
  size?: DatePickerInputProps["size"]
  label?: string
  maxDate?: Date
  minDate?: Date
}

const toDate = (iso: string | null): Date | null => {
  if (!iso) return null
  const d = new Date(iso + "T00:00:00")

  return isNaN(d.getTime()) ? null : d
}

const toISO = (d: Date | null): string | null => {
  if (!d) return null
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")

  return `${y}-${m}-${day}`
}

export const DateRangePicker = ({
  value,
  onChange,
  placeholder = "Select date range",
  clearable = true,
  size = "xs",
  label,
  maxDate,
  minDate
}: DateRangePickerProps) => {
  const dateValue: [Date | null, Date | null] = useMemo(() => [toDate(value[0]), toDate(value[1])], [value])

  const handleChange = useCallback(
    (val: [Date | null, Date | null]) => {
      onChange([toISO(val[0]), toISO(val[1])])
    },
    [onChange]
  )

  return (
    <DatePickerInput
      type="range"
      value={dateValue}
      onChange={handleChange}
      placeholder={placeholder}
      clearable={clearable}
      size={size}
      label={label}
      maxDate={maxDate}
      minDate={minDate}
      valueFormat="YYYY-MM-DD"
      popoverProps={{ withinPortal: true }}
    />
  )
}
