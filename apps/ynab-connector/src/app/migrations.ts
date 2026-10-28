import * as Commands from "../domains/commands/migrations.ts"
import * as Connections from "../domains/connections/migrations.ts"

export const migrations = {
  "2026102901_ynab_connections": Connections.setup,
  "2026102902_ynab_commands": Commands.setup
}
