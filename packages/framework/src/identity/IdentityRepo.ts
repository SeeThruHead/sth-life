import { Context, DateTime, Effect, Layer, Option, Schema } from "effect"
import { SqlClient, SqlError, SqlSchema } from "effect/sql"
import { DayCutoffHour, TimeZoneName } from "@sth-life/kernel/Day.ts"
import { ApiTokenId, SessionId, UserId } from "@sth-life/kernel/Ids.ts"
import { DisplayName, PasswordHash, Subject, User, Username } from "./Account.ts"
import { ApiTokenName, ApiTokenSummary, SecretHash } from "./ApiToken.ts"
import { StoredSettings } from "./Preferences.ts"
import type { Preferences } from "./Preferences.ts"

export class IdentityRepoError extends Schema.TaggedError<IdentityRepoError, { readonly brand: unique symbol }>()(
  "IdentityRepoError",
  { cause: Schema.Defect() }
) {}

const repoError = Effect.mapError((cause: SqlError.SqlError | Schema.SchemaError) => new IdentityRepoError({ cause }))

const SettingsJson = Schema.fromJsonString(StoredSettings)

const UserRow = Schema.Struct({
  id: UserId,
  subject: Subject,
  display_name: DisplayName,
  time_zone: TimeZoneName,
  day_cutoff_hour: DayCutoffHour,
  settings: SettingsJson
})

const toUser = (row: typeof UserRow.Type): User => ({
  id: row.id,
  subject: row.subject,
  displayName: row.display_name,
  preferences: { timeZone: row.time_zone, dayCutoffHour: row.day_cutoff_hour, ...row.settings }
})

const UserIdRow = Schema.Struct({ user_id: UserId })

const SettingsRow = Schema.Struct({ id: UserId, settings: Schema.fromJsonString(Schema.Unknown) })

const PasswordRow = Schema.Struct({ user_id: UserId, password_hash: PasswordHash })

const UsernameRow = Schema.Struct({ username: Username })

const TokenRow = Schema.Struct({ id: ApiTokenId, name: ApiTokenName, created_at: Schema.String })

const ListedRow = Schema.Struct({
  id: UserId,
  subject: Subject,
  display_name: DisplayName,
  username: Schema.NullOr(Username)
})

export type ListedUser = {
  readonly id: UserId
  readonly subject: Subject
  readonly displayName: DisplayName
  readonly username: Username | null
}

const coreSettingsOf = (preferences: Preferences): typeof StoredSettings.Type => ({
  appearance: preferences.appearance,
  hideFromAgents: preferences.hideFromAgents,
  keys: preferences.keys
})

export class IdentityRepo extends Context.Service<
  IdentityRepo,
  {
    insertUser(user: User, now: DateTime.Utc): Effect.Effect<void, IdentityRepoError>
    findUserBySubject(subject: Subject): Effect.Effect<Option.Option<User>, IdentityRepoError>
    findUser(id: UserId): Effect.Effect<Option.Option<User>, IdentityRepoError>
    savePreferences(id: UserId, preferences: Preferences): Effect.Effect<void, IdentityRepoError>
    insertPassword(entry: {
      readonly userId: UserId
      readonly username: Username
      readonly hash: PasswordHash
      readonly now: DateTime.Utc
    }): Effect.Effect<void, IdentityRepoError>
    findPassword(
      username: Username
    ): Effect.Effect<Option.Option<{ readonly userId: UserId; readonly hash: PasswordHash }>, IdentityRepoError>
    findUsername(userId: UserId): Effect.Effect<Option.Option<Username>, IdentityRepoError>
    insertApiToken(token: {
      readonly id: ApiTokenId
      readonly userId: UserId
      readonly name: ApiTokenName
      readonly tokenHash: SecretHash
      readonly now: DateTime.Utc
    }): Effect.Effect<void, IdentityRepoError>
    findUserIdByApiToken(tokenHash: SecretHash): Effect.Effect<Option.Option<UserId>, IdentityRepoError>
    listApiTokens(userId: UserId): Effect.Effect<ReadonlyArray<ApiTokenSummary>, IdentityRepoError>
    revokeApiToken(userId: UserId, id: ApiTokenId, now: DateTime.Utc): Effect.Effect<boolean, IdentityRepoError>
    revokeAllApiTokens(userId: UserId, now: DateTime.Utc): Effect.Effect<void, IdentityRepoError>
    readonly listUsers: Effect.Effect<ReadonlyArray<ListedUser>, IdentityRepoError>
    renameUser(id: UserId, displayName: DisplayName): Effect.Effect<boolean, IdentityRepoError>
    deleteUser(id: UserId): Effect.Effect<boolean, IdentityRepoError>
    insertSession(session: {
      readonly id: SessionId
      readonly userId: UserId
      readonly tokenHash: SecretHash
      readonly now: DateTime.Utc
      readonly expiresAt: DateTime.Utc
    }): Effect.Effect<void, IdentityRepoError>
    findUserIdBySession(
      tokenHash: SecretHash,
      now: DateTime.Utc
    ): Effect.Effect<Option.Option<UserId>, IdentityRepoError>
    endSession(tokenHash: SecretHash, now: DateTime.Utc): Effect.Effect<void, IdentityRepoError>
    settingsOf(userId: UserId): Effect.Effect<Option.Option<unknown>, IdentityRepoError>
    readonly everyonesSettings: Effect.Effect<
      ReadonlyArray<{ readonly userId: UserId; readonly settings: unknown }>,
      IdentityRepoError
    >
    mergeSettings(userId: UserId, settings: string): Effect.Effect<void, IdentityRepoError>
  }
>()("sth-life/framework/identity/IdentityRepo") {
  static readonly layer: Layer.Layer<IdentityRepo, never, SqlClient.SqlClient> = Layer.effect(
    IdentityRepo,
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient

      const userBySubject = SqlSchema.findOneOption({
        Request: Subject,
        Result: UserRow,
        execute: (subject) => sql`SELECT * FROM identity_users WHERE subject = ${subject}`
      })

      const userById = SqlSchema.findOneOption({
        Request: UserId,
        Result: UserRow,
        execute: (id) => sql`SELECT * FROM identity_users WHERE id = ${id}`
      })

      const passwordByUsername = SqlSchema.findOneOption({
        Request: Username,
        Result: PasswordRow,
        execute: (username) => sql`SELECT user_id, password_hash FROM identity_passwords WHERE username = ${username}`
      })

      const usernameByUser = SqlSchema.findOneOption({
        Request: UserId,
        Result: UsernameRow,
        execute: (userId) => sql`SELECT username FROM identity_passwords WHERE user_id = ${userId}`
      })

      const userIdByApiToken = SqlSchema.findOneOption({
        Request: SecretHash,
        Result: UserIdRow,
        execute: (hash) =>
          sql`SELECT user_id FROM identity_api_tokens WHERE token_hash = ${hash} AND revoked_at IS NULL`
      })

      const tokensOf = SqlSchema.findAll({
        Request: UserId,
        Result: TokenRow,
        execute: (userId) =>
          sql`SELECT id, name, created_at FROM identity_api_tokens WHERE user_id = ${userId} AND revoked_at IS NULL ORDER BY created_at, rowid`
      })

      const userIdBySession = SqlSchema.findOneOption({
        Request: Schema.Struct({ hash: SecretHash, now: Schema.String }),
        Result: UserIdRow,
        execute: ({ hash, now }) =>
          sql`SELECT user_id FROM identity_sessions WHERE token_hash = ${hash} AND expires_at > ${now} AND ended_at IS NULL`
      })

      const encodeSettings = Schema.encodeEffect(SettingsJson)

      const insertUser = Effect.fn("IdentityRepo.insertUser")(function* (user: User, now: DateTime.Utc) {
        const settings = yield* encodeSettings(coreSettingsOf(user.preferences))

        yield* sql`
          INSERT INTO identity_users (id, subject, display_name, time_zone, day_cutoff_hour, settings, created_at)
          VALUES (${user.id}, ${user.subject}, ${user.displayName}, ${user.preferences.timeZone},
                  ${user.preferences.dayCutoffHour}, ${settings}, ${DateTime.formatIso(now)})
        `
      }, repoError)

      const findUserBySubject = Effect.fn("IdentityRepo.findUserBySubject")(function* (subject: Subject) {
        const found = yield* userBySubject(subject)

        return Option.map(found, toUser)
      }, repoError)

      const findUser = Effect.fn("IdentityRepo.findUser")(function* (id: UserId) {
        const found = yield* userById(id)

        return Option.map(found, toUser)
      }, repoError)

      const savePreferences = Effect.fn("IdentityRepo.savePreferences")(function* (
        id: UserId,
        preferences: Preferences
      ) {
        const settings = yield* encodeSettings(coreSettingsOf(preferences))

        yield* sql`
          UPDATE identity_users
          SET time_zone = ${preferences.timeZone}, day_cutoff_hour = ${preferences.dayCutoffHour},
              settings = json_patch(settings, ${settings})
          WHERE id = ${id}
        `
      }, repoError)

      const insertPassword = Effect.fn("IdentityRepo.insertPassword")(function* (entry: {
        readonly userId: UserId
        readonly username: Username
        readonly hash: PasswordHash
        readonly now: DateTime.Utc
      }) {
        yield* sql`
          INSERT INTO identity_passwords (user_id, username, password_hash, created_at)
          VALUES (${entry.userId}, ${entry.username}, ${entry.hash}, ${DateTime.formatIso(entry.now)})
        `
      }, repoError)

      const findPassword = Effect.fn("IdentityRepo.findPassword")(function* (username: Username) {
        const found = yield* passwordByUsername(username)

        return Option.map(found, (row) => ({
          userId: row.user_id,
          hash: row.password_hash
        }))
      }, repoError)

      const findUsername = Effect.fn("IdentityRepo.findUsername")(function* (userId: UserId) {
        const found = yield* usernameByUser(userId)

        return Option.map(found, (row) => row.username)
      }, repoError)

      const insertApiToken = Effect.fn("IdentityRepo.insertApiToken")(function* (token: {
        readonly id: ApiTokenId
        readonly userId: UserId
        readonly name: ApiTokenName
        readonly tokenHash: SecretHash
        readonly now: DateTime.Utc
      }) {
        yield* sql`
          INSERT INTO identity_api_tokens (id, user_id, name, token_hash, created_at)
          VALUES (${token.id}, ${token.userId}, ${token.name}, ${token.tokenHash}, ${DateTime.formatIso(token.now)})
        `
      }, repoError)

      const findUserIdByApiToken = Effect.fn("IdentityRepo.findUserIdByApiToken")(function* (tokenHash: SecretHash) {
        const found = yield* userIdByApiToken(tokenHash)

        return Option.map(found, (row) => row.user_id)
      }, repoError)

      const listApiTokens = Effect.fn("IdentityRepo.listApiTokens")(function* (userId: UserId) {
        const rows = yield* tokensOf(userId)

        return yield* Schema.decodeEffect(Schema.Array(ApiTokenSummary))(
          rows.map((row) => ({ id: row.id, name: row.name, createdAt: row.created_at }))
        )
      }, repoError)

      const revokeApiToken = Effect.fn("IdentityRepo.revokeApiToken")(function* (
        userId: UserId,
        id: ApiTokenId,
        now: DateTime.Utc
      ) {
        const at = DateTime.formatIso(now)

        const rows =
          yield* sql`UPDATE identity_api_tokens SET revoked_at = ${at} WHERE user_id = ${userId} AND id = ${id} AND revoked_at IS NULL RETURNING id`

        return rows.length > 0
      }, repoError)

      const revokeAllApiTokens = Effect.fn("IdentityRepo.revokeAllApiTokens")(function* (
        userId: UserId,
        now: DateTime.Utc
      ) {
        yield* sql`UPDATE identity_api_tokens SET revoked_at = ${DateTime.formatIso(now)} WHERE user_id = ${userId} AND revoked_at IS NULL`
      }, repoError)

      const everyUser = SqlSchema.findAll({
        Request: Schema.Void,
        Result: ListedRow,
        execute: () => sql`
          SELECT u.id, u.subject, u.display_name, p.username
          FROM identity_users u LEFT JOIN identity_passwords p ON p.user_id = u.id
          ORDER BY u.created_at, u.id
        `
      })

      const listUsers = Effect.map(everyUser(undefined), (rows) =>
        rows.map((row) => ({
          id: row.id,
          subject: row.subject,
          displayName: row.display_name,
          username: row.username
        }))
      ).pipe(repoError, Effect.withSpan("IdentityRepo.listUsers"))

      const renameUser = Effect.fn("IdentityRepo.renameUser")(function* (id: UserId, displayName: DisplayName) {
        const rows = yield* sql`UPDATE identity_users SET display_name = ${displayName} WHERE id = ${id} RETURNING id`

        return rows.length > 0
      }, repoError)

      const deleteUser = Effect.fn("IdentityRepo.deleteUser")(function* (id: UserId) {
        return yield* sql.withTransaction(
          Effect.gen(function* () {
            yield* sql`DELETE FROM identity_api_tokens WHERE user_id = ${id}`
            yield* sql`DELETE FROM identity_sessions WHERE user_id = ${id}`
            yield* sql`DELETE FROM identity_passwords WHERE user_id = ${id}`
            const rows = yield* sql`DELETE FROM identity_users WHERE id = ${id} RETURNING id`

            return rows.length > 0
          })
        )
      }, repoError)

      const insertSession = Effect.fn("IdentityRepo.insertSession")(function* (session: {
        readonly id: SessionId
        readonly userId: UserId
        readonly tokenHash: SecretHash
        readonly now: DateTime.Utc
        readonly expiresAt: DateTime.Utc
      }) {
        yield* sql`
          INSERT INTO identity_sessions (id, user_id, token_hash, created_at, expires_at)
          VALUES (${session.id}, ${session.userId}, ${session.tokenHash}, ${DateTime.formatIso(session.now)}, ${DateTime.formatIso(session.expiresAt)})
        `
      }, repoError)

      const findUserIdBySession = Effect.fn("IdentityRepo.findUserIdBySession")(function* (
        tokenHash: SecretHash,
        now: DateTime.Utc
      ) {
        const found = yield* userIdBySession({ hash: tokenHash, now: DateTime.formatIso(now) })

        return Option.map(found, (row) => row.user_id)
      }, repoError)

      const endSession = Effect.fn("IdentityRepo.endSession")(function* (tokenHash: SecretHash, now: DateTime.Utc) {
        yield* sql`UPDATE identity_sessions SET ended_at = ${DateTime.formatIso(now)} WHERE token_hash = ${tokenHash} AND ended_at IS NULL`
      }, repoError)

      const settingsById = SqlSchema.findOneOption({
        Request: UserId,
        Result: SettingsRow,
        execute: (id) => sql`SELECT id, settings FROM identity_users WHERE id = ${id}`
      })

      const allSettings = SqlSchema.findAll({
        Request: Schema.Void,
        Result: SettingsRow,
        execute: () => sql`SELECT id, settings FROM identity_users ORDER BY created_at, id`
      })

      const settingsOf = Effect.fn("IdentityRepo.settingsOf")(function* (userId: UserId) {
        const found = yield* settingsById(userId)

        return Option.map(found, (row) => row.settings)
      }, repoError)

      const everyonesSettings = Effect.map(allSettings(undefined), (rows) =>
        rows.map((row) => ({ userId: row.id, settings: row.settings }))
      ).pipe(repoError, Effect.withSpan("IdentityRepo.everyonesSettings"))

      const mergeSettings = Effect.fn("IdentityRepo.mergeSettings")(function* (userId: UserId, settings: string) {
        yield* sql`UPDATE identity_users SET settings = json_patch(settings, ${settings}) WHERE id = ${userId}`
      }, repoError)

      return IdentityRepo.of({
        settingsOf,
        everyonesSettings,
        mergeSettings,
        insertUser,
        findUserBySubject,
        findUser,
        savePreferences,
        insertPassword,
        findPassword,
        findUsername,
        insertApiToken,
        findUserIdByApiToken,
        listApiTokens,
        revokeApiToken,
        revokeAllApiTokens,
        listUsers,
        renameUser,
        deleteUser,
        insertSession,
        findUserIdBySession,
        endSession
      })
    })
  )
}
