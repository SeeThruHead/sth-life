import { Context, Effect } from "effect"
import { ownStore } from "@sth-life/kernel/Ids.ts"
import type { StoreId, UserId } from "@sth-life/kernel/Ids.ts"

export type Access = { readonly owns: (userId: UserId, storeId: StoreId) => Effect.Effect<boolean> }

export const ownStoreOnly: Access = { owns: (userId, storeId) => Effect.succeed(ownStore(userId) === storeId) }

export const StoreAccess = Context.Reference<Access>("sth-life/framework/StoreAccess", {
  defaultValue: () => ownStoreOnly
})
