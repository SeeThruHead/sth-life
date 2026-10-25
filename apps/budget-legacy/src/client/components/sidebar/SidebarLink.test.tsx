import { describe, it, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { MantineProvider } from "@mantine/core"
import { SidebarLink } from "./SidebarLink"

const wrap = (ui: React.ReactElement) => render(<MantineProvider>{ui}</MantineProvider>)

describe("SidebarLink", () => {
  it("renders the label text", () => {
    wrap(<SidebarLink to="/budget" label="Budget" icon={<span data-testid="icon">icon</span>} active={false} />)
    expect(screen.getByText("Budget")).toBeInTheDocument()
  })

  it("renders the icon", () => {
    wrap(<SidebarLink to="/budget" label="Budget" icon={<span data-testid="icon">icon</span>} active={false} />)
    expect(screen.getByTestId("icon")).toBeInTheDocument()
  })

  it("renders as a link with the correct href", () => {
    wrap(<SidebarLink to="/accounts" label="All Accounts" icon={<span>icon</span>} active={false} />)
    const link = screen.getByRole("link", { name: /All Accounts/ })
    expect(link).toHaveAttribute("href", "/accounts")
  })

  it("applies active state via data-active attribute", () => {
    wrap(<SidebarLink to="/budget" label="Budget" icon={<span>icon</span>} active={true} />)
    const link = screen.getByRole("link", { name: /Budget/ })
    expect(link).toHaveAttribute("data-active", "true")
  })

  it("does not set data-active when not active", () => {
    wrap(<SidebarLink to="/budget" label="Budget" icon={<span>icon</span>} active={false} />)
    const link = screen.getByRole("link", { name: /Budget/ })
    expect(link).not.toHaveAttribute("data-active", "true")
  })

  it("renders rightSection when provided", () => {
    wrap(
      <SidebarLink
        to="/budget"
        label="Budget"
        icon={<span>icon</span>}
        active={false}
        rightSection={<span data-testid="badge">3</span>}
      />
    )
    expect(screen.getByTestId("badge")).toBeInTheDocument()
  })

  it("uses custom linkComponent when provided", () => {
    const CustomLink = (props: any) => <div data-testid="custom-link" {...props} />
    wrap(<SidebarLink to="/budget" label="Budget" icon={<span>icon</span>} active={false} linkComponent={CustomLink} />)
    expect(screen.getByTestId("custom-link")).toBeInTheDocument()
  })
})
