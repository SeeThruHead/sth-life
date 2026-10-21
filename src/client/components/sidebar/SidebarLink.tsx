import { NavLink } from "@mantine/core"

export interface SidebarLinkProps {
  to: string
  label: string
  icon: React.ReactNode
  active: boolean
  rightSection?: React.ReactNode
  linkComponent?: React.ElementType
}

export const SidebarLink = ({
  to,
  label,
  icon,
  active,
  rightSection,
  linkComponent: LinkComp = "a"
}: SidebarLinkProps) => (
  <NavLink
    component={LinkComp as any}
    href={to}
    label={label}
    leftSection={icon}
    active={active}
    rightSection={rightSection}
    data-mantine-color-scheme="dark"
    variant="filled"
    styles={{
      root: {
        borderRadius: 6,
        height: 34,
        marginBottom: 2,
        color: "var(--sidebar-text)",
        backgroundColor: "transparent",
        "--nl-hover": "var(--sidebar-hover)",
        "--nl-bg": "var(--sidebar-active)",
        "--nl-color": "var(--sidebar-text-active)"
      },
      label: {
        fontSize: 14,
        fontWeight: active ? 600 : 400,
        color: "inherit",
        whiteSpace: "nowrap",
        overflow: "hidden",
        textOverflow: "ellipsis"
      }
    }}
    color="brand"
  />
)
