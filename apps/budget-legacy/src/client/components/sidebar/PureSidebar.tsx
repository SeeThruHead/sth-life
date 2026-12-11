import { useState } from "react"
import { Stack, Text, Box, UnstyledButton, Group } from "@mantine/core"
import { IconLayoutGrid, IconList, IconPlus } from "@tabler/icons-react"
import type { AccountView } from "../../types"
import { SidebarLink } from "./SidebarLink"
import { AccountGroup } from "./AccountGroup"
import { groupAccounts, groupTotal } from "./groupAccounts"

export interface PureSidebarProps {
  budgetName: string
  accounts: AccountView[]
  activePath: string
  onAddAccountClick: () => void
  linkComponent?: React.ElementType
  footer?: React.ReactNode
}

export const PureSidebar = ({
  budgetName,
  accounts,
  activePath,
  onAddAccountClick,
  linkComponent: LinkComp = "a",
  footer
}: PureSidebarProps) => {
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set())
  const { cash, tracking, closed } = groupAccounts(accounts)

  const toggleGroup = (group: string) => {
    setCollapsedGroups((prev) => {
      const next = new Set(prev)
      next.has(group) ? next.delete(group) : next.add(group)

      return next
    })
  }

  return (
    <Stack id="sidebar" gap={0} h="100%">
      <Box px="sm" py="sm" bd="0 0 1px 0 solid var(--sidebar-border)">
        <Text size="sm" fw={700} c="var(--sidebar-text-active)">
          {budgetName}
        </Text>
        <Text size="xs" c="var(--sidebar-text-muted)">
          Personal Budget
        </Text>
      </Box>

      <Box px={6} pt="xs">
        <SidebarLink
          to="/budget"
          label="Budget"
          icon={<IconLayoutGrid size={18} />}
          active={activePath === "/budget"}
          linkComponent={LinkComp}
        />
        <SidebarLink
          to="/accounts"
          label="All Accounts"
          icon={<IconList size={18} />}
          active={activePath === "/accounts"}
          linkComponent={LinkComp}
        />
      </Box>

      <Box px={6} pt="sm" style={{ flex: 1, overflow: "auto" }}>
        {cash.length > 0 && (
          <AccountGroup
            label="CASH"
            accounts={cash}
            total={groupTotal(cash)}
            collapsed={collapsedGroups.has("cash")}
            onToggle={() => toggleGroup("cash")}
            activePath={activePath}
            linkComponent={LinkComp}
          />
        )}
        {tracking.length > 0 && (
          <AccountGroup
            label="TRACKING"
            accounts={tracking}
            total={groupTotal(tracking)}
            collapsed={collapsedGroups.has("tracking")}
            onToggle={() => toggleGroup("tracking")}
            activePath={activePath}
            linkComponent={LinkComp}
          />
        )}
        {closed.length > 0 && (
          <AccountGroup
            label="CLOSED"
            accounts={closed}
            total={groupTotal(closed)}
            collapsed={collapsedGroups.has("closed")}
            onToggle={() => toggleGroup("closed")}
            activePath={activePath}
            linkComponent={LinkComp}
          />
        )}

        <UnstyledButton onClick={onAddAccountClick} w="100%" py={6} px={6} style={{ borderRadius: 4 }}>
          <Group gap={6}>
            <IconPlus size={14} color="var(--mantine-color-brand-5)" />
            <Text size="xs" fw={600} c="var(--mantine-color-brand-5)">
              Add Account
            </Text>
          </Group>
        </UnstyledButton>
      </Box>

      {footer && (
        <Box px="sm" py="xs" bd="1px 0 0 0 solid var(--sidebar-border)">
          {footer}
        </Box>
      )}
    </Stack>
  )
}
