import { Context } from "effect"
import { RpcMiddleware } from "effect/rpc"
import { Unauthenticated } from "./Auth.ts"
import type { Person } from "./Person.ts"

export const hostPath = (slice: string): `/slices/${string}/rpc` => `/slices/${slice}/rpc`

export class Caller extends Context.Service<Caller, { readonly person: Person }>()("sth-life/framework/Slice/Caller") {}

export class SliceCaller extends RpcMiddleware.Service<SliceCaller, { provides: Caller }>()(
  "sth-life/framework/Slice/SliceCaller",
  { error: Unauthenticated }
) {}
