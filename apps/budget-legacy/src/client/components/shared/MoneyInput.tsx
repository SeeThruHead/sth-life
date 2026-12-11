import { TextInput } from "@mantine/core"
import type { TextInputProps } from "@mantine/core"
import { useState, useRef, useEffect, useCallback } from "react"

const fmtDisplay = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" })

type ParseResult =
  | { kind: "empty" }
  | { kind: "absolute"; value: number }
  | { kind: "relative"; op: "+" | "-"; operand: number; result: number }
  | { kind: "invalid" }

const parse = (input: string, current: number): ParseResult => {
  const trimmed = input.replace(/[$,]/g, "").trim()

  if (trimmed === "") return { kind: "empty" }

  const relMatch = /^([+-])\s*(.+)$/.exec(trimmed)

  if (relMatch && relMatch[1] && relMatch[2]) {
    const op = relMatch[1] as "+" | "-"
    const num = parseFloat(relMatch[2])

    if (isNaN(num)) return { kind: "invalid" }
    const result = op === "+" ? current + num : current - num

    return { kind: "relative", op, operand: num, result }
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
    if (out.length === 0 && (ch === "+" || ch === "-")) {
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

export interface MoneyInputProps extends Omit<TextInputProps, "value" | "onChange" | "onSubmit"> {
  value: number
  onChange: (value: number) => void
  onCommit?: (resolvedValue: number) => void
}

export const MoneyInput = ({ value, onChange, onCommit, onKeyDown, ...rest }: MoneyInputProps) => {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState("")
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (editing) {
      setTimeout(() => inputRef.current?.select(), 0)
    }
  }, [editing])

  const resolve = useCallback(
    (t: string): number | null => {
      const p = parse(t, value)

      switch (p.kind) {
        case "empty":
          return null
        case "absolute":
          return p.value
        case "relative":
          return p.result
        case "invalid":
          return null
      }
    },
    [value]
  )

  const doCommit = useCallback(
    (triggerSubmit: boolean) => {
      const v = resolve(text)

      if (v !== null) {
        onChange(v)

        if (triggerSubmit) onCommit?.(v)
      }

      setEditing(false)
      setText("")
    },
    [text, resolve, onChange, onCommit]
  )

  const startEdit = () => {
    setEditing(true)
    setText("")
  }

  if (!editing) {
    return (
      <TextInput
        ref={inputRef}
        value={fmtDisplay(value)}
        readOnly
        onClick={startEdit}
        onFocus={startEdit}
        styles={{
          input: { cursor: "text" }
        }}
        {...rest}
      />
    )
  }

  return (
    <TextInput
      ref={inputRef}
      value={text}
      placeholder={fmtDisplay(value)}
      onChange={(e) => setText(sanitize(e.currentTarget.value))}
      onBlur={() => doCommit(false)}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault()
          doCommit(true)
        }

        if (e.key === "Escape") {
          e.preventDefault()
          setEditing(false)
          setText("")
        }

        onKeyDown?.(e)
      }}
      {...rest}
    />
  )
}
