import { Schema } from "effect"
import { RpcMiddleware } from "effect/rpc"
import type { Actor } from "@sth-life/kernel/Actor.ts"

export class Unauthenticated extends Schema.TaggedError<Unauthenticated, { readonly brand: unique symbol }>()(
  "Unauthenticated",
  {}
) {}

export class Authenticated extends RpcMiddleware.Service<Authenticated, { provides: Actor }>()(
  "sth-life/framework/Auth/Authenticated",
  { error: Unauthenticated }
) {}
