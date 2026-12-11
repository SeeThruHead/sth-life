import { Context, Effect, Layer, Option, Schema } from "effect"
import type { UserId } from "@sth-life/kernel/Ids.ts"
import { IdentityRepo } from "./IdentityRepo.ts"

export type AppSettings<S> = {
  of(userId: UserId): Effect.Effect<S>
  update(userId: UserId, patch: Partial<S>): Effect.Effect<S>
  readonly everyone: Effect.Effect<ReadonlyArray<{ readonly userId: UserId; readonly settings: S }>>
}

export const layer = <Id, S, I>(
  key: Context.Key<Id, AppSettings<S>>,
  stored: Schema.Codec<S, I>
): Layer.Layer<Id, never, IdentityRepo> =>
  Layer.effect(
    key,
    Effect.gen(function* () {
      const repo = yield* IdentityRepo
      const decode = (raw: unknown) => Schema.decodeUnknownEffect(stored)(raw).pipe(Effect.orDie)
      const encode = Schema.encodeEffect(Schema.fromJsonString(stored))

      const of = Effect.fn("AppSettings.of")(function* (userId: UserId) {
        const raw = yield* repo.settingsOf(userId).pipe(Effect.orDie)

        if (Option.isNone(raw)) return yield* Effect.die(`actor ${userId} has no user row`)

        return yield* decode(raw.value)
      })

      const update = Effect.fn("AppSettings.update")(function* (userId: UserId, patch: Partial<S>) {
        const settings = { ...(yield* of(userId)), ...patch }
        const json = yield* encode(settings).pipe(Effect.orDie)

        yield* repo.mergeSettings(userId, json).pipe(Effect.orDie)

        return settings
      })

      const everyone = Effect.gen(function* () {
        const rows = yield* repo.everyonesSettings.pipe(Effect.orDie)

        return yield* Effect.forEach(rows, (row) =>
          Effect.map(decode(row.settings), (settings) => ({ userId: row.userId, settings }))
        )
      }).pipe(Effect.withSpan("AppSettings.everyone"))

      return { of, update, everyone }
    })
  )
