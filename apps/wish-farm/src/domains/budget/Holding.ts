import type { WishKind } from "@sth-life/wish-farm-contract/WishFarm.ts"

export const holdGroup = "Wish Farm Holds"

export const holdCategory = "Habit rewards"

export const heldOf = (asked: number, treatBalance: number): number => Math.max(0, Math.min(asked, treatBalance))

export type Destination = { readonly to: WishKind; readonly wishName: string; readonly categoryId: string }

export type Candidate = { readonly wishName: string; readonly categoryId: string }

export const destinationOf = (
  perfect: boolean,
  now: { readonly treat: Candidate | undefined; readonly saving: Candidate | undefined },
  heldFrom: Candidate
): Destination => {
  if (!perfect && now.saving !== undefined) return { to: "saving", ...now.saving }

  return { to: "treat", ...(now.treat ?? heldFrom) }
}
