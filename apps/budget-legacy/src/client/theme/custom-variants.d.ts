import type { MantineSize } from "@mantine/core"

declare module "@mantine/core" {
  export interface ButtonProps {
    variant?:
      | "primary"
      | "secondary"
      | "danger"
      | "danger-subtle"
      | "warning"
      | "filled"
      | "outline"
      | "light"
      | "white"
      | "subtle"
      | "default"
      | "gradient"
      | "transparent"
  }
}
