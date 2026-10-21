import type { Store } from "@livestore/livestore"
import { Context } from "effect"
import type { Effect } from "effect"

export class Stores extends Context.Service<
  Stores,
  {
    forStore(storeId: string): Effect.Effect<Store>
  }
>()("sth-life/framework/Stores") {}
