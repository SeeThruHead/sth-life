import { type ReactNode, useState } from "react"
import { Popover, TextInput, Button, Stack, Group } from "@mantine/core"

export interface AddCategoryFormData {
  name: string
  group: string
}

export interface AddCategoryPopoverProps {
  opened: boolean
  onClose: () => void
  onSubmit: (data: AddCategoryFormData) => Promise<void>
  group: string
  target: ReactNode
}

export const AddCategoryPopover = ({ opened, onClose, onSubmit, group, target }: AddCategoryPopoverProps) => {
  const [name, setName] = useState("")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  const handleClose = () => {
    setName("")
    setError("")
    onClose()
  }

  const handleSubmit = async () => {
    if (!name.trim()) {
      setError("Name is required")

      return
    }

    setSaving(true)
    setError("")

    try {
      await onSubmit({ name: name.trim(), group })
      handleClose()
    } catch (e: any) {
      setError(e.message ?? "Failed to create category")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Popover opened={opened} onClose={handleClose} position="bottom" withArrow>
      <Popover.Target>
        <span>{target}</span>
      </Popover.Target>
      <Popover.Dropdown>
        <Stack gap="sm">
          <TextInput
            placeholder="New category"
            value={name}
            onChange={(e) => setName(e.currentTarget.value)}
            error={error || undefined}
            data-autofocus
            onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
          />
          <Group gap="xs" justify="flex-end">
            <Button variant="subtle" onClick={handleClose} size="compact-sm">
              Cancel
            </Button>
            <Button variant="primary" onClick={handleSubmit} loading={saving} size="compact-sm">
              Save
            </Button>
          </Group>
        </Stack>
      </Popover.Dropdown>
    </Popover>
  )
}
