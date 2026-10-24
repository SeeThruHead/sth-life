# bank-feed

Bank Feed pulls transactions from the bank through pluggable sources and checks them every day against the ledger entered by hand (YNAB now, budget later): it clears what matches, asks about likely typos, flags what is missing, and reconciles only when the balances agree. The design is in the root `docs/plan.md` (Bank Feed) and the tickets under the epic `sl-g7kz` in the root `.tickets/`.

For now the app is only its pure core (`src/domains`): the bank-side parsers and, next, matching. The server, UI and YNAB connection come next, built on `packages/framework` and `packages/platform` the same way the other apps are (from the app generator, `sl-2jbn`, once it exists), so it looks and behaves like them; only Bank Feed's domain code is its own. Never copy another app's folder and strip it.

- No bank password is ever stored or used, and no bank website is automated. Sources read only what Shane downloads or pastes himself.
- Bank data never goes through an LLM: parsing and matching are plain code.
- Run things through package.json scripts or moon (`bun run moon run bank-feed:<task>`).
