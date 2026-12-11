import { Context, DateTime, Effect, Layer, Schema } from "effect"
import { LiveError, commit, read, storeOf } from "@sth-life/framework/Live.ts"
import { Stores } from "@sth-life/framework/Stores.ts"
import { BoardId } from "@sth-life/habits-domain/Ids.ts"
import type { UserId } from "@sth-life/habits-domain/Ids.ts"
import { Board, BoardName, Tile } from "@sth-life/habits-domain/dashboards/Board.ts"
import { events } from "@sth-life/habits-domain/dashboards/Events.ts"
import { ownStore } from "@sth-life/kernel/Ids.ts"

export class DashboardsRepoError extends Schema.TaggedError<DashboardsRepoError, { readonly brand: unique symbol }>()(
  "DashboardsRepoError",
  { cause: Schema.Defect() }
) {}

const repoError = Effect.mapError((cause: LiveError) => new DashboardsRepoError({ cause }))

const TilesJson = Schema.fromJsonString(Schema.Array(Tile))

const Boards = Schema.Array(Schema.Struct({ id: BoardId, name: BoardName, tiles: TilesJson }))

const Found = Schema.Array(Schema.Struct({ id: Schema.String }))

const BackupBoards = Schema.Array(
  Schema.Struct({
    id: BoardId,
    name: BoardName,
    tiles: TilesJson,
    created_at: Schema.DateTimeUtcFromString,
    updated_at: Schema.DateTimeUtcFromString
  })
)

export type SavedBoard = { readonly board: Board; readonly createdAt: DateTime.Utc; readonly updatedAt: DateTime.Utc }

export class DashboardsRepo extends Context.Service<
  DashboardsRepo,
  {
    list(userId: UserId): Effect.Effect<ReadonlyArray<Board>, DashboardsRepoError>
    backup(userId: UserId): Effect.Effect<ReadonlyArray<SavedBoard>, DashboardsRepoError>
    restore(userId: UserId, saved: SavedBoard): Effect.Effect<void, DashboardsRepoError>
    insert(userId: UserId, board: Board, now: DateTime.Utc): Effect.Effect<void, DashboardsRepoError>
    update(userId: UserId, board: Board, now: DateTime.Utc): Effect.Effect<boolean, DashboardsRepoError>
    remove(userId: UserId, id: BoardId): Effect.Effect<boolean, DashboardsRepoError>
  }
>()("habits/domains/dashboards/DashboardsRepo") {
  static readonly layer: Layer.Layer<DashboardsRepo, never, Stores> = Layer.effect(
    DashboardsRepo,
    Effect.gen(function* () {
      const context = yield* Effect.context<Stores>()

      const exists = Effect.fnUntraced(function* (userId: UserId, id: BoardId) {
        const store = yield* storeOf(ownStore(userId))

        return (yield* read(store, "SELECT id FROM dashboards_boards WHERE id = $id", { id }, Found)).length > 0
      })

      const list = Effect.fn("DashboardsRepo.list")(
        function* (userId: UserId) {
          const store = yield* storeOf(ownStore(userId))

          return yield* read(
            store,
            "SELECT id, name, tiles FROM dashboards_boards ORDER BY position, rowid",
            {},
            Boards
          )
        },
        repoError,
        Effect.provideContext(context)
      )

      const backup = Effect.fn("DashboardsRepo.backup")(
        function* (userId: UserId) {
          const store = yield* storeOf(ownStore(userId))

          const found = yield* read(
            store,
            "SELECT id, name, tiles, created_at, updated_at FROM dashboards_boards ORDER BY position, rowid",
            {},
            BackupBoards
          )

          return found.map(({ created_at, updated_at, ...board }) => ({
            board,
            createdAt: created_at,
            updatedAt: updated_at
          }))
        },
        repoError,
        Effect.provideContext(context)
      )

      const restore = Effect.fn("DashboardsRepo.restore")(
        function* (userId: UserId, saved: SavedBoard) {
          const store = yield* storeOf(ownStore(userId))
          const createdAt = DateTime.formatIso(saved.createdAt)
          const updatedAt = DateTime.formatIso(saved.updatedAt)

          yield* commit(store, events.boardCreated({ board: saved.board, at: createdAt }))
          yield* updatedAt === createdAt
            ? Effect.void
            : commit(store, events.boardSaved({ board: saved.board, at: updatedAt }))
        },
        repoError,
        Effect.provideContext(context)
      )

      const insert = Effect.fn("DashboardsRepo.insert")(
        function* (userId: UserId, board: Board, now: DateTime.Utc) {
          const store = yield* storeOf(ownStore(userId))

          yield* commit(store, events.boardCreated({ board, at: DateTime.formatIso(now) }))
        },
        repoError,
        Effect.provideContext(context)
      )

      const update = Effect.fn("DashboardsRepo.update")(
        function* (userId: UserId, board: Board, now: DateTime.Utc) {
          const store = yield* storeOf(ownStore(userId))

          if (!(yield* exists(userId, board.id))) return false

          yield* commit(store, events.boardSaved({ board, at: DateTime.formatIso(now) }))

          return true
        },
        repoError,
        Effect.provideContext(context)
      )

      const remove = Effect.fn("DashboardsRepo.remove")(
        function* (userId: UserId, id: BoardId) {
          const store = yield* storeOf(ownStore(userId))

          if (!(yield* exists(userId, id))) return false

          yield* commit(store, events.boardRemoved({ boardId: id }))

          return true
        },
        repoError,
        Effect.provideContext(context)
      )

      return DashboardsRepo.of({ list, insert, update, remove, backup, restore })
    })
  )
}
