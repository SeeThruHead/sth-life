import { Effect } from "effect"
import { ActorResolver } from "@sth-life/framework/Authentication.ts"
import * as Internal from "@sth-life/framework/Internal.ts"
import { WishFarmRefused } from "@sth-life/wish-farm-contract/WishFarm.ts"

export const refused = (reason: string) => new WishFarmRefused({ reason })

export const userFor = Effect.fnUntraced(function* (person: Internal.Person) {
  const resolver = yield* ActorResolver

  const subject = yield* Effect.fromOption(Internal.subjectFor("wish-farm", person)).pipe(
    Effect.mapError(() => refused("that person doesn't use Wish Farm"))
  )

  const user = yield* resolver.userOf(subject)

  return yield* Effect.fromOption(user).pipe(Effect.mapError(() => refused("that person doesn't use Wish Farm")))
})
