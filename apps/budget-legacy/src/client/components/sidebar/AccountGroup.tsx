import { Box, Group, Text, NavLink, UnstyledButton } from "@mantine/core"
import { IconChevronDown, IconChevronRight } from "@tabler/icons-react"
import type { AccountView } from "../../types"
import { accountIcon } from "./accountIcon"
import { formatDollars } from "../../lib/format"

export interface AccountGroupProps {
  label: string
  accounts: AccountView[]
  total: number
  collapsed: boolean
  onToggle: () => void
  activePath: string
  linkComponent?: React.ElementType
}

export const AccountGroup = ({
  label,
  accounts,
  total,
  collapsed,
  onToggle,
  activePath,
  linkComponent: LinkComp = "a"
}: AccountGroupProps) => (
  <Box mb="xs">
    <UnstyledButton onClick={onToggle} w="100%" py={4} px={6} style={{ borderRadius: 4 }}>
      <Group justify="space-between">
        <Group gap={4}>
          {collapsed ? (
            <IconChevronRight size={12} color="var(--sidebar-text-muted)" />
          ) : (
            <IconChevronDown size={12} color="var(--sidebar-text-muted)" />
          )}
          <Text size="xs" fw={700} c="var(--sidebar-text-muted)" tt="uppercase">
            {label}
          </Text>
        </Group>
        <Text size="xs" fw={600} c="var(--sidebar-text-muted)">
          {formatDollars(total)}
        </Text>
      </Group>
    </UnstyledButton>

    {!collapsed &&
      accounts.map((account) => (
        <NavLink
          key={account.id}
          component={LinkComp as any}
          href={`/accounts/${account.id}`}
          label={account.name}
          leftSection={accountIcon(account.type)}
          active={activePath === `/accounts/${account.id}`}
          rightSection={
            <Text size="xs" c={account.balance < 0 ? "var(--sidebar-negative-balance)" : "var(--sidebar-text-muted)"}>
              {formatDollars(account.balance)}
            </Text>
          }
          data-mantine-color-scheme="dark"
          variant="filled"
          styles={{
            root: {
              borderRadius: 6,
              height: 30,
              paddingLeft: 20,
              marginBottom: 1,
              color: "var(--sidebar-text)",
              backgroundColor: "transparent",
              "--nl-hover": "var(--sidebar-hover)",
              "--nl-bg": "var(--sidebar-active)",
              "--nl-color": "var(--sidebar-text-active)"
            },
            label: {
              fontSize: 13,
              color: "inherit",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis"
            }
          }}
          color="brand"
        />
      ))}
  </Box>
)
