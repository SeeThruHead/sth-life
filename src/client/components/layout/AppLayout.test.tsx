import { describe, it, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { MantineProvider } from "@mantine/core"
import { AppLayout } from "./AppLayout"

const wrap = (ui: React.ReactElement) => render(<MantineProvider>{ui}</MantineProvider>)

describe("AppLayout", () => {
  it("renders the sidebar content", () => {
    wrap(
      <AppLayout sidebar={<div data-testid="sidebar">Sidebar</div>}>
        <div>Main Content</div>
      </AppLayout>
    )
    expect(screen.getByTestId("sidebar")).toBeInTheDocument()
    expect(screen.getByText("Sidebar")).toBeInTheDocument()
  })

  it("renders children in the main area", () => {
    wrap(
      <AppLayout sidebar={<div>Sidebar</div>}>
        <div data-testid="main-content">Main Content</div>
      </AppLayout>
    )
    expect(screen.getByTestId("main-content")).toBeInTheDocument()
    expect(screen.getByText("Main Content")).toBeInTheDocument()
  })

  it("renders both sidebar and main content together", () => {
    wrap(
      <AppLayout sidebar={<nav>Navigation</nav>}>
        <main>Page Content</main>
      </AppLayout>
    )
    expect(screen.getByText("Navigation")).toBeInTheDocument()
    expect(screen.getByText("Page Content")).toBeInTheDocument()
  })

  it("renders complex children", () => {
    wrap(
      <AppLayout sidebar={<div>Sidebar</div>}>
        <div>
          <h1>Title</h1>
          <p>Description</p>
          <button>Action</button>
        </div>
      </AppLayout>
    )
    expect(screen.getByText("Title")).toBeInTheDocument()
    expect(screen.getByText("Description")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Action" })).toBeInTheDocument()
  })
})
