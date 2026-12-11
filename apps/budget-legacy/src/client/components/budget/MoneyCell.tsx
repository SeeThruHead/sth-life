import { useState, useRef, useEffect } from "react"
import { Text, TextInput } from "@mantine/core"

const fmt = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" })

const fmtShort = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })

type Op = "+" | "-" | "*" | "/"

type ParseResult =
  | { kind: "empty" }
  | { kind: "absolute"; value: number }
  | { kind: "relative"; op: Op; operand: number; result: number }
  | { kind: "invalid" }

const parse = (input: string, current: number): ParseResult => {
  const trimmed = input.trim()

  if (trimmed === "") return { kind: "empty" }

  const relMatch = trimmed.match(/^([+\-*/])\s*(.+)$/)

  if (relMatch) {
    const op = relMatch[1]! as Op
    const num = parseFloat(relMatch[2]!)

    if (isNaN(num)) return { kind: "invalid" }
    let result: number

    switch (op) {
      case "+":
        result = current + num
        break
      case "-":
        result = current - num
        break
      case "*":
        result = current * num
        break
      case "/":
        if (num === 0) return { kind: "invalid" }
        result = current / num
        break
    }

    return { kind: "relative", op, operand: num, result: result! }
  }

  const num = parseFloat(trimmed)

  if (isNaN(num)) return { kind: "invalid" }

  return { kind: "absolute", value: num }
}

const sanitize = (raw: string): string => {
  let out = ""
  let hasOp = false
  let hasSpace = false
  let hasDot = false

  for (const ch of raw) {
    if (out.length === 0 && "+-*/".includes(ch)) {
      out += ch
      hasOp = true
      continue
    }

    if (ch === " " && hasOp && !hasSpace && out.length > 0 && !/\d/.test(out[out.length - 1]!)) {
      out += ch
      hasSpace = true
      continue
    }

    if (ch === "." && !hasDot) {
      out += ch
      hasDot = true
      continue
    }

    if (/\d/.test(ch)) {
      out += ch
      continue
    }
  }

  return out
}

const CELL_HEIGHT = 28

export interface MoneyCellProps {
  value: number
  onChange: (newValue: number) => void
  readOnly?: boolean
  autoFocus?: boolean
  c?: string
}

export const MoneyCell = ({ value, onChange, readOnly, autoFocus, c }: MoneyCellProps) => {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState("")
  const [saving, setSaving] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (editing) inputRef.current?.focus()
  }, [editing])

  useEffect(() => {
    if (autoFocus && !editing && !readOnly) {
      setEditing(true)
      setText("")
    }
  }, [autoFocus])

  const textRef = useRef(text)
  textRef.current = text

  const parsed = parse(text, value)

  const resolveFromText = (t: string): number | null => {
    const p = parse(t, value)

    switch (p.kind) {
      case "empty":
        return 0
      case "absolute":
        return p.value
      case "relative":
        return p.result
      case "invalid":
        return null
    }
  }

  const save = () => {
    if (saving) return
    const v = resolveFromText(textRef.current)

    if (v !== null) {
      setSaving(true)
      onChange(v)
      setSaving(false)
    }

    setEditing(false)
    setText("")
  }

  const cancel = () => {
    setEditing(false)
    setText("")
  }

  const startEdit = (e: React.MouseEvent) => {
    if (readOnly) return
    e.stopPropagation()
    setEditing(true)
    setText("")
  }

  if (!editing) {
    return (
      <Text
        size="sm"
        c={c}
        role="button"
        onClick={startEdit}
        style={{
          cursor: readOnly ? "default" : "text",
          height: CELL_HEIGHT,
          lineHeight: `${CELL_HEIGHT}px`,
          textAlign: "right"
        }}
      >
        {fmt(value)}
      </Text>
    )
  }

  return (
    <TextInput
      ref={inputRef}
      size="xs"
      value={text}
      placeholder={fmtShort(value)}
      onChange={(e) => {
        const v = sanitize(e.currentTarget.value)
        textRef.current = v
        setText(v)
      }}
      onBlur={save}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault()
          save()
        }

        if (e.key === "Escape") {
          e.preventDefault()
          cancel()
        }

        e.stopPropagation()
      }}
      styles={{
        root: { height: CELL_HEIGHT },
        wrapper: { height: CELL_HEIGHT },
        input: {
          textAlign: "right",
          height: CELL_HEIGHT,
          minHeight: CELL_HEIGHT,
          fontVariantNumeric: "tabular-nums",
          fontSize: "var(--mantine-font-size-sm)"
        }
      }}
    />
  )
}
