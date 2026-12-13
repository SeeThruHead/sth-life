import { Array, Brand, Effect, Option, Predicate, Schema, SchemaAST } from "effect"
import { Mac } from "effect/crypto"
import * as Fake from "./Fake.ts"
import * as Privacy from "./Privacy.ts"
import * as ReportKey from "./ReportKey.ts"

export type Redacted = { readonly json: Schema.Json } & Brand.Brand<"Redacted">

const redacted = Brand.nominal<Redacted>()

type Digester = (label: string) => Effect.Effect<Fake.Digest>

type Entry = readonly [name: string, field: Schema.Json]

const isArray = (value: Schema.Json): value is Schema.JsonArray => globalThis.Array.isArray(value)

const isObject = (value: Schema.Json): value is Schema.JsonObject => Predicate.isObject(value)

const matches = (ast: SchemaAST.AST) => Schema.is(Schema.toEncoded(Schema.make<Schema.Top>(ast)))

const encodedSide = (ast: SchemaAST.AST): Option.Option<SchemaAST.AST> =>
  Option.map(Option.fromNullishOr(ast.encoding), (links) => Array.lastNonEmpty(links).to)

const fakeText = (digest: Digester) => (original: string) =>
  Effect.map(digest(`text\u0000${original}`), (bytes) => Fake.text(bytes, original))

const fakeKey = (digest: Digester) => (original: string) =>
  Effect.map(digest(`key\u0000${original}`), (bytes) => Fake.key(bytes, original))

const fakeAmount = (digest: Digester) => (original: number) =>
  Effect.map(digest(`amount\u0000${String(original)}`), (bytes) => Fake.amount(bytes, original))

const fakeId = (digest: Digester) => (original: string) => Effect.map(digest(`id\u0000${original}`), Fake.id)

const fakeBoolean = (digest: Digester) => (original: boolean) =>
  Effect.map(digest("boolean"), (bytes) => Fake.flip(bytes, original))

const unknownValue =
  (digest: Digester) =>
  (value: Schema.Json): Effect.Effect<Schema.Json> => {
    if (value === null) return Effect.succeed(null)

    if (Predicate.isString(value)) return fakeText(digest)(value)

    if (Predicate.isNumber(value)) return fakeAmount(digest)(value)

    if (Predicate.isBoolean(value)) return fakeBoolean(digest)(value)

    if (isArray(value)) return Effect.forEach(value, unknownValue(digest))

    return Effect.map(Effect.forEach(Object.entries(value), unknownEntry(digest)), Object.fromEntries)
  }

const unknownEntry =
  (digest: Digester) =>
  ([name, field]: Entry) =>
    Effect.all([fakeKey(digest)(name), unknownValue(digest)(field)])

const privateLeaf =
  (digest: Digester) =>
  (fake: Privacy.Fake, value: Schema.Json): Effect.Effect<Schema.Json> => {
    if (fake === "id" && Predicate.isString(value)) return fakeId(digest)(value)

    if (fake === "amount" && Predicate.isNumber(value)) return fakeAmount(digest)(value)

    return unknownValue(digest)(value)
  }

const byPrivacy =
  (digest: Digester) =>
  (privacy: Privacy.Privacy, value: Schema.Json): Effect.Effect<Schema.Json> =>
    Privacy.Privacy.match(privacy, {
      Public: () => Effect.succeed(value),
      Secret: () => Effect.succeed(Fake.secret),
      Private: ({ fake }) => privateLeaf(digest)(fake, value)
    })

const elementSchema =
  (ast: SchemaAST.Arrays, length: number) =>
  (index: number): Option.Option<SchemaAST.AST> => {
    if (index < ast.elements.length) return Option.fromNullishOr(ast.elements[index])

    const [spread, ...trailing] = ast.rest
    const trailingStart = length - trailing.length

    if (index >= trailingStart) return Option.fromNullishOr(trailing[index - trailingStart])

    return Option.fromNullishOr(spread)
  }

const arrays = (digest: Digester) => (ast: SchemaAST.Arrays, value: Schema.JsonArray) => {
  const schemaAt = elementSchema(ast, value.length)

  return Effect.forEach(value, (item, index) =>
    Option.match(schemaAt(index), {
      onNone: () => unknownValue(digest)(item),
      onSome: (element) => redactAt(digest)(element, item)
    })
  )
}

const keyName = (digest: Digester) => (parameter: SchemaAST.AST, name: string) =>
  Effect.filterOrElse(redactAt(digest)(parameter, name), Predicate.isString, () => fakeKey(digest)(name))

const property =
  (digest: Digester, ast: SchemaAST.Objects) =>
  ([name, field]: Entry) => {
    const declared = ast.propertySignatures.find((signature) => signature.name === name)

    if (declared !== undefined) return Effect.all([Effect.succeed(name), redactAt(digest)(declared.type, field)])

    const indexed = ast.indexSignatures.find((signature) => matches(signature.parameter)(name))

    if (indexed === undefined) return unknownEntry(digest)([name, field])

    return Effect.all([keyName(digest)(indexed.parameter, name), redactAt(digest)(indexed.type, field)])
  }

const objects = (digest: Digester) => (ast: SchemaAST.Objects, value: Schema.JsonObject) =>
  Effect.map(Effect.forEach(Object.entries(value), property(digest, ast)), Object.fromEntries)

const keptWhen =
  (digest: Digester) =>
  (kept: boolean, value: Schema.Json): Effect.Effect<Schema.Json> =>
    kept ? Effect.succeed(value) : unknownValue(digest)(value)

const union = (digest: Digester) => (ast: SchemaAST.Union, value: Schema.Json) =>
  Option.match(
    Array.findFirst(ast.types, (member) => matches(member)(value)),
    {
      onNone: () => unknownValue(digest)(value),
      onSome: (member) => redactAt(digest)(member, value)
    }
  )

const byShape =
  (digest: Digester) =>
  (ast: SchemaAST.AST, value: Schema.Json): Effect.Effect<Schema.Json> => {
    switch (ast._tag) {
      case "Literal":
        return keptWhen(digest)(value === ast.literal, value)
      case "Enum":
        return keptWhen(digest)(
          ast.enums.some(([, member]) => member === value),
          value
        )
      case "Null":
        return keptWhen(digest)(value === null, value)
      case "Arrays":
        return isArray(value) ? arrays(digest)(ast, value) : unknownValue(digest)(value)
      case "Objects":
        return isObject(value) ? objects(digest)(ast, value) : unknownValue(digest)(value)
      case "Union":
        return union(digest)(ast, value)
      case "Suspend":
        return redactAt(digest)(ast.thunk(), value)
      default:
        return unknownValue(digest)(value)
    }
  }

const unannotated =
  (digest: Digester) =>
  (ast: SchemaAST.AST, value: Schema.Json): Effect.Effect<Schema.Json> =>
    Option.match(encodedSide(ast), {
      onNone: () => byShape(digest)(ast, value),
      onSome: (encoded) => redactAt(digest)(encoded, value)
    })

const redactAt =
  (digest: Digester) =>
  (ast: SchemaAST.AST, value: Schema.Json): Effect.Effect<Schema.Json> =>
    Option.match(Privacy.of(ast), {
      onNone: () => unannotated(digest)(ast, value),
      onSome: (privacy) => byPrivacy(digest)(privacy, value)
    })

export const redact = Effect.fn("Redaction.redact")(function* (report: {
  readonly schema: Schema.Top
  readonly key: ReportKey.ReportKey
  readonly value: Schema.Json
}) {
  const mac = yield* Mac.Mac
  const value = yield* redactAt(ReportKey.digester(mac, report.key))(report.schema.ast, report.value)

  return redacted({ json: value })
})
