import type { Meta, StoryObj } from "@storybook/react-vite"
import { Button, Box, Group, SimpleGrid, Stack, Text, Title } from "@mantine/core"

const meta: Meta = {
  title: "Shared/ButtonVariants"
}

export default meta

type Story = StoryObj

interface VariantDef {
  variant: "primary" | "secondary" | "danger" | "danger-subtle" | "warning"
  label: string
  desc: string
}

const variantGroups: { heading: string; variants: VariantDef[] }[] = [
  {
    heading: "Primary Actions",
    variants: [{ variant: "primary", label: "Primary", desc: "Filled brand — main CTA" }]
  },
  {
    heading: "Secondary Actions",
    variants: [{ variant: "secondary", label: "Secondary", desc: "Outline brand — supporting actions" }]
  },
  {
    heading: "Destructive Actions",
    variants: [
      { variant: "danger", label: "Danger", desc: "Filled red — irreversible actions" },
      { variant: "danger-subtle", label: "Danger Subtle", desc: "Subtle red — soft destructive hint" }
    ]
  },
  {
    heading: "Cautionary Actions",
    variants: [{ variant: "warning", label: "Warning", desc: "Filled orange — proceed with care" }]
  }
]

function StateLabel({ children }: { children: string }) {
  return (
    <Text size="xs" fw={600} c="dimmed" tt="uppercase" mb={4}>
      {children}
    </Text>
  )
}

export const AllStates: Story = {
  name: "All Semantic Variants",
  render: () => (
    <Box maw={720} mx="auto" p="xl">
      <Title order={2} mb="xl">
        Semantic Button Variants
      </Title>

      <Stack gap={36}>
        {variantGroups.map(({ heading, variants }) => (
          <Box key={heading}>
            <Text fw={700} size="lg" mb="xs">
              {heading}
            </Text>

            {variants.map(({ variant, label, desc }) => (
              <Box key={variant} mb="md">
                <Text size="sm" c="dimmed" mb="sm">
                  {label} — {desc}
                </Text>

                <SimpleGrid cols={3} spacing="md">
                  <Box>
                    <StateLabel>Default</StateLabel>
                    <Button variant={variant}>{label}</Button>
                  </Box>

                  <Box>
                    <StateLabel>Disabled</StateLabel>
                    <Button variant={variant} disabled>
                      {label}
                    </Button>
                  </Box>

                  <Box>
                    <StateLabel>Loading</StateLabel>
                    <Button variant={variant} loading>
                      {label}
                    </Button>
                  </Box>
                </SimpleGrid>
              </Box>
            ))}
          </Box>
        ))}
      </Stack>
    </Box>
  )
}

export const SideBySide: Story = {
  name: "Quick Comparison",
  render: () => (
    <Box maw={600} mx="auto" p="xl">
      <Title order={3} mb="lg">
        All variants at a glance
      </Title>

      <SimpleGrid cols={5} spacing="md" verticalSpacing="lg">
        {(["primary", "secondary", "danger", "danger-subtle", "warning"] as const).map((variant) => (
          <Stack key={variant} align="center" gap="xs">
            <Button variant={variant}>{variant}</Button>
            <Text size="xs" c="dimmed">
              {variant}
            </Text>
          </Stack>
        ))}
      </SimpleGrid>
    </Box>
  )
}
