import type { Store } from "@livestore/livestore"
import { Context } from "effect"
import type { Effect } from "effect"
import type { StoreId } from "@sth-life/kernel/Ids.ts"

export class Stores extends Context.Service<
  Stores,
  {
    forStore(storeId: StoreId): Effect.Effect<Store>
  }
>()("sth-life/framework/Stores") {}
