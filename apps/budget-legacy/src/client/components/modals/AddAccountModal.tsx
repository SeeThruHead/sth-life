import { useState } from "react"
import { Modal, TextInput, Button, Stack, Text } from "@mantine/core"
import { MoneyInput } from "../shared/MoneyInput"

export interface AddAccountFormData {
  name: string
  balance: number
}

export interface AddAccountModalProps {
  opened: boolean
  onClose: () => void
  onSubmit: (data: AddAccountFormData) => Promise<void>
}

export const AddAccountModal = ({ opened, onClose, onSubmit }: AddAccountModalProps) => {
  const [name, setName] = useState("")
  const [balance, setBalance] = useState<number>(0)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  const reset = () => {
    setName("")
    setBalance(0)
    setError("")
  }

  const handleSubmit = async () => {
    if (!name.trim()) {
      setError("Name is required")

      return
    }

    setSaving(true)
    setError("")

    try {
      await onSubmit({ name: name.trim(), balance })
      reset()
      onClose()
    } catch (e: any) {
      setError(e.message ?? "Failed to create account")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      opened={opened}
      onClose={() => {
        reset()
        onClose()
      }}
      title="Add Account"
      centered
    >
      <Stack gap="md">
        <TextInput
          label="Account name"
          placeholder="e.g. Main Checking"
          value={name}
          onChange={(e) => setName(e.currentTarget.value)}
          error={error && !name.trim() ? error : undefined}
          data-autofocus
          onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
        />
        <MoneyInput label="Current balance" value={balance} onChange={setBalance} />
        {error && name.trim() && (
          <Text c="var(--budget-danger-filled)" fz={14}>
            {error}
          </Text>
        )}
        <Button variant="primary" onClick={handleSubmit} loading={saving} fullWidth>
          Add Account
        </Button>
      </Stack>
    </Modal>
  )
}
