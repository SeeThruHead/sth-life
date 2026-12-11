# house/boundaries

Imports respect sth-life's boundaries:

- a domain never imports another domain; cross-domain steps belong in a handler
- only `*Repo.ts`, `migrations.ts`, `framework/` and tests import `effect/sql`
- client code never imports server code or server-only packages (`bun`, `@effect/platform-bun`, SQL)
- a concept module (types and pure functions) never imports `Context` or `Layer`
- forms use `@sth-life/framework/Form.ts`, not `foldkit/fieldValidation`
- `handlers.ts` never imports a transport (`effect/rpc`, `effect/ai`, `effect/http`)

## Why

Each boundary keeps one kind of code from depending on another, so a change stays inside the module that owns it and the client bundle never pulls in server code.

## Fix

Move the import to the layer that owns it: cross-domain steps into a handler, SQL into a `*Repo.ts`, server code behind the contract, services into the domain's service file.
