import { assert, describe, it } from "@effect/vitest"
import { Effect, Layer } from "effect"
import { Actor } from "@sth-life/kernel/Actor.ts"
import { UserId } from "@sth-life/kernel/Ids.ts"
import { atNow, Infrastructure } from "../test/support.ts"
import { adminStatus, backUpNow, restoreBackup } from "./AdminBackup.ts"
import { Admins } from "./Admins.ts"
import { Outbox } from "./Outbox.ts"
import { OutboxRepo } from "./OutboxRepo.ts"
import * as Snapshot from "./Snapshot.ts"

const admin = Actor.of({ userId: UserId.make("01900000-0000-7000-8000-0000000000aa") })
const member = Actor.of({ userId: UserId.make("01900000-0000-7000-8000-0000000000bb") })

const OnlyFirst = Layer.succeed(Admins)(Admins.of({ check: (userId) => Effect.succeed(userId === admin.userId) }))

const Services = Layer.mergeAll(
  Snapshot.layer("notes", Effect.void),
  Outbox.layer([]).pipe(Layer.provide(OutboxRepo.layer)),
  OnlyFirst
).pipe(Layer.provideMerge(Infrastructure))

const as = (actor: typeof admin) => Effect.provideService(Actor, actor)

describe("admin backups", () => {
  it.effect("an admin backs up the whole app and restores it; their status says they may", () =>
    Effect.gen(function* () {
      yield* atNow
      const backup = yield* backUpNow.run({}).pipe(as(admin))
      const restored = yield* restoreBackup.run({ file: backup.file }).pipe(as(admin))
      const readable = yield* backUpNow.run({ readable: true }).pipe(as(admin))

      assert.deepStrictEqual(JSON.parse(backup.file).exportedAt, "2026-10-18T16:00:00.000Z")
      assert.deepStrictEqual(restored.rows, 0)
      assert.include(readable.file, '\n  "format": "sth-life/notes database"')
      assert.deepStrictEqual(yield* adminStatus.run({}).pipe(as(admin)), { admin: true })
    }).pipe(Effect.provide(Services))
  )

  it.effect("anyone else can neither back up nor restore, and is told so", () =>
    Effect.gen(function* () {
      const backup = yield* backUpNow.run({}).pipe(as(admin))
      const refusedBackup = yield* Effect.flip(backUpNow.run({}).pipe(as(member)))
      const refusedRestore = yield* Effect.flip(restoreBackup.run({ file: backup.file }).pipe(as(member)))

      assert.strictEqual(refusedBackup.message, "Only an admin of this app can back it up or restore it")
      assert.strictEqual(refusedRestore._tag, "NotAdmin")
      assert.deepStrictEqual(yield* adminStatus.run({ about: "backups" }).pipe(as(member)), { admin: false })
    }).pipe(Effect.provide(Services))
  )
})
