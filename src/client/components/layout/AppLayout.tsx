import { AppShell } from "@mantine/core"

export interface AppLayoutProps {
  sidebar: React.ReactNode
  children: React.ReactNode
}

export const AppLayout = ({ sidebar, children }: AppLayoutProps) => (
  <AppShell
    navbar={{ width: 260, breakpoint: "sm" }}
    padding={0}
    styles={{
      root: { height: "100vh" },
      main: { height: "100vh", overflow: "auto", backgroundColor: "var(--mantine-color-body)" },
      navbar: {
        backgroundColor: "var(--sidebar-bg)",
        borderRight: "none"
      }
    }}
  >
    <AppShell.Navbar>{sidebar}</AppShell.Navbar>
    <AppShell.Main>{children}</AppShell.Main>
  </AppShell>
)
