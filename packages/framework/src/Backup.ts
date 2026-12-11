import { Effect, Schema } from "effect"

export class BackupUnreadable extends Schema.TaggedError<BackupUnreadable, { readonly brand: unique symbol }>()(
  "BackupUnreadable",
  { reason: Schema.String }
) {
  override get message() {
    return this.reason
  }
}

const Envelope = Schema.Struct({
  format: Schema.String,
  version: Schema.Int,
  exportedAt: Schema.String,
  data: Schema.Unknown
})

type Reader<A> = { readonly version: number; readonly read: (data: unknown) => Effect.Effect<A, BackupUnreadable> }

export type Format<A> = {
  readonly app: string
  readonly version: number
  readonly write: (data: A, exportedAt: string, options?: { readonly readable?: boolean }) => Effect.Effect<string>
  readonly read: (file: string) => Effect.Effect<A, BackupUnreadable>
  readonly next: <B, I>(schema: Schema.Codec<B, I>, upgrade: (previous: A) => B) => Format<B>
}

const reading =
  <A, I>(schema: Schema.Codec<A, I>, version: number) =>
  (data: unknown): Effect.Effect<A, BackupUnreadable> =>
    Schema.decodeUnknownEffect(schema)(data).pipe(
      Effect.mapError(() => new BackupUnreadable({ reason: `That backup's contents don't match format ${version}` }))
    )

const envelopeOf = (file: string) =>
  Schema.decodeEffect(Schema.fromJsonString(Envelope))(file).pipe(
    Effect.mapError(() => new BackupUnreadable({ reason: "That file isn't a backup" }))
  )

const formatOf = <A, I>(app: string, schema: Schema.Codec<A, I>, readers: ReadonlyArray<Reader<A>>): Format<A> => {
  const version = readers.length
  const name = `sth-life/${app}`

  const read = Effect.fnUntraced(function* (file: string) {
    const envelope = yield* envelopeOf(file)

    if (envelope.format !== name)
      return yield* new BackupUnreadable({
        reason: `That backup is from ${envelope.format.replace("sth-life/", "")}, not ${app}`
      })
    const reader = readers.find((each) => each.version === envelope.version)

    if (reader === undefined)
      return yield* new BackupUnreadable({
        reason: `That backup is format ${envelope.version}, newer than this version of ${app} reads (up to ${version}); update the app first`
      })

    return yield* reader.read(envelope.data)
  })

  const write = (data: A, exportedAt: string, options?: { readonly readable?: boolean }) =>
    Schema.encodeEffect(schema)(data).pipe(
      Effect.flatMap((encoded) =>
        Schema.encodeEffect(Schema.fromJsonString(Schema.Unknown, { space: options?.readable === true ? 2 : 0 }))({
          format: name,
          version,
          exportedAt,
          data: encoded
        })
      ),
      Effect.orDie
    )

  const next = <B, J>(nextSchema: Schema.Codec<B, J>, upgrade: (previous: A) => B): Format<B> =>
    formatOf(app, nextSchema, [
      ...readers.map((reader) => ({
        version: reader.version,
        read: (data: unknown) => Effect.map(reader.read(data), upgrade)
      })),
      { version: version + 1, read: reading(nextSchema, version + 1) }
    ])

  return { app, version, write, read, next }
}

export const format = <A, I>(app: string, schema: Schema.Codec<A, I>): Format<A> =>
  formatOf(app, schema, [{ version: 1, read: reading(schema, 1) }])
