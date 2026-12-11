import { Context, DateTime, Effect, Layer } from "effect"
import type { SecureRandom } from "effect/crypto"
import { BoardId } from "@sth-life/habits-domain/Ids.ts"
import type { UserId } from "@sth-life/habits-domain/Ids.ts"
import { newId } from "@sth-life/kernel/NewId.ts"
import { DashboardsRepo } from "./DashboardsRepo.ts"
import type { SavedBoard } from "./DashboardsRepo.ts"
import { BoardNotFound, defaultLayouts } from "@sth-life/habits-domain/dashboards/Board.ts"
import type { Board, BoardLayout } from "@sth-life/habits-domain/dashboards/Board.ts"

export class Dashboards extends Context.Service<
  Dashboards,
  {
    list(userId: UserId): Effect.Effect<ReadonlyArray<Board>>
    seedDefaults(userId: UserId): Effect.Effect<ReadonlyArray<Board>>
    create(userId: UserId, layout: BoardLayout): Effect.Effect<Board>
    save(userId: UserId, board: Board): Effect.Effect<Board, BoardNotFound>
    remove(userId: UserId, id: BoardId): Effect.Effect<void, BoardNotFound>
    backup(userId: UserId): Effect.Effect<ReadonlyArray<SavedBoard>>
    restore(userId: UserId, boards: ReadonlyArray<SavedBoard>): Effect.Effect<void>
  }
>()("habits/domains/dashboards/Dashboards") {
  static readonly layerNoDeps: Layer.Layer<Dashboards, never, DashboardsRepo | SecureRandom.SecureRandom> =
    Layer.effect(
      Dashboards,
      Effect.gen(function* () {
        const repo = yield* DashboardsRepo
        const context = yield* Effect.context<SecureRandom.SecureRandom>()

        const list = Effect.fn("Dashboards.list")(function* (userId: UserId) {
          return yield* repo.list(userId)
        }, Effect.orDie)

        const create = Effect.fn("Dashboards.create")(
          function* (userId: UserId, layout: BoardLayout) {
            const board: Board = { id: yield* newId(BoardId), ...layout }
            const now = yield* DateTime.now

            yield* repo.insert(userId, board, now)

            return board
          },
          Effect.orDie,
          Effect.provideContext(context)
        )

        const seedDefaults = Effect.fn("Dashboards.seedDefaults")(function* (userId: UserId) {
          const existing = yield* list(userId)

          if (existing.length > 0) return existing

          return yield* Effect.forEach(defaultLayouts, (layout) => create(userId, layout))
        })

        const save = Effect.fn("Dashboards.save")(function* (userId: UserId, board: Board) {
          const now = yield* DateTime.now
          const found = yield* repo.update(userId, board, now).pipe(Effect.orDie)

          if (!found) return yield* new BoardNotFound({ boardId: board.id })

          return board
        })

        const remove = Effect.fn("Dashboards.remove")(function* (userId: UserId, id: BoardId) {
          const found = yield* repo.remove(userId, id).pipe(Effect.orDie)

          if (!found) return yield* new BoardNotFound({ boardId: id })
        })

        const backup = Effect.fn("Dashboards.backup")(function* (userId: UserId) {
          return yield* repo.backup(userId)
        }, Effect.orDie)

        const restore = Effect.fn("Dashboards.restore")(function* (userId: UserId, boards: ReadonlyArray<SavedBoard>) {
          const existing = yield* repo.list(userId)
          yield* Effect.forEach(existing, (board) => repo.remove(userId, board.id), { discard: true })
          yield* Effect.forEach(boards, (saved) => repo.restore(userId, saved), { discard: true })
        }, Effect.orDie)

        return Dashboards.of({ list, seedDefaults, create, save, remove, backup, restore })
      })
    )

  static readonly layer = this.layerNoDeps.pipe(Layer.provide(DashboardsRepo.layer))
}
