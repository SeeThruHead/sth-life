import { assert, layer } from "@effect/vitest"
import { Effect, Layer, Predicate, Schema } from "effect"
import { Mac, SecureRandom } from "effect/crypto"
import { cases } from "./Planted.testing.ts"
import * as Privacy from "./Privacy.ts"
import { redact } from "./Redaction.ts"
import * as ReportKey from "./ReportKey.ts"

const crypto = Mac.layerWebCrypto.pipe(Layer.provide(SecureRandom.layerWebCrypto))

const toJson = Schema.encodeSync(Schema.fromJsonString(Schema.Json))

const redactedPayeeOf = Schema.decodeUnknownSync(
  Schema.Struct({
    id: Schema.String,
    name: Schema.String,
    kind: Schema.String,
    note: Schema.String,
    hidden: Schema.Boolean,
    token: Schema.Json,
    colour: Schema.String
  })
)

const pairOf = Schema.decodeUnknownSync(Schema.Tuple([Schema.Json, Schema.Json]))

const isContainer = (json: Schema.Json): json is Schema.JsonArray | Schema.JsonObject =>
  Predicate.isObject(json) || Array.isArray(json)

const numbersIn = (json: Schema.Json): ReadonlyArray<number> => {
  if (Predicate.isNumber(json)) return [json]

  if (!isContainer(json)) return []

  return Object.values(json).flatMap(numbersIn)
}

const redactWithNewKey = Effect.fnUntraced(function* (schema: Schema.Top, value: Schema.Json) {
  const key = yield* ReportKey.make
  const redacted = yield* redact({ schema, key, value })

  return redacted.json
})

const uuidV7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

const Money = Schema.Int.pipe(Schema.brand("Money"), Privacy.amount)

const Payee = Schema.Struct({
  id: Schema.String.pipe(Schema.brand("PayeeId"), Privacy.id),
  name: Schema.String.pipe(Schema.brand("PayeeName"), Privacy.text),
  kind: Schema.Literals(["person", "store"]),
  note: Schema.String,
  hidden: Schema.Boolean,
  token: Schema.String.pipe(Privacy.secret),
  colour: Schema.String.pipe(Privacy.public)
})

const Colour = { Red: "red", Blue: "blue" } as const

layer(crypto)("redaction", (it) => {
  it.effect("leaves no planted marker anywhere in what it returns, for generated schemas and values", () =>
    Effect.forEach(
      cases(300),
      Effect.fnUntraced(function* (planted) {
        const redacted = yield* redactWithNewKey(planted.schema, planted.value)
        const text = toJson(redacted)
        const numbers = new Set(numbersIn(redacted))

        assert.deepStrictEqual(
          planted.markerStrings.filter((marker) => text.includes(marker)),
          [],
          text
        )
        assert.deepStrictEqual(
          planted.markerNumbers.filter((marker) => numbers.has(marker)),
          [],
          text
        )
        assert.deepStrictEqual(
          planted.publicStrings.filter((shown) => !text.includes(shown)),
          [],
          text
        )
      }),
      { discard: true }
    )
  )

  it.effect("gives the same value the same fake everywhere within one report key", () =>
    Effect.forEach(
      cases(150),
      Effect.fnUntraced(function* (planted) {
        const key = yield* ReportKey.make
        const pair = Schema.Tuple([planted.schema, planted.schema])
        const once = yield* redact({ schema: pair, key, value: [planted.value, planted.value] })
        const again = yield* redact({ schema: pair, key, value: [planted.value, planted.value] })
        const [first, second] = pairOf(once.json)

        assert.deepStrictEqual(once.json, again.json)
        assert.deepStrictEqual(first, second)
      }),
      { discard: true }
    )
  )

  it.effect("replaces each annotated field by its kind and keeps only what is public or fixed by the schema", () =>
    Effect.gen(function* () {
      const redacted = yield* redactWithNewKey(Payee, {
        id: "0190d6a1-7b2c-7c3d-8e4f-0123456789ab",
        name: "Generated Name",
        kind: "store",
        note: "abc",
        hidden: true,
        token: "generated-token",
        colour: "teal"
      })

      const fields = redactedPayeeOf(redacted)

      assert.match(fields.id, uuidV7)
      assert.notStrictEqual(fields.id, "0190d6a1-7b2c-7c3d-8e4f-0123456789ab")
      assert.match(fields.name, /^[a-z]{8}$/)
      assert.strictEqual(fields.kind, "store")
      assert.match(fields.note, /^[a-z]{2}$/)
      assert.deepStrictEqual(fields.token, { "~redacted": true })
      assert.strictEqual(fields.colour, "teal")
    })
  )

  it.effect("keeps an amount's sign and number of digits, and gives a different report key different fakes", () =>
    Effect.gen(function* () {
      const first = yield* redactWithNewKey(Schema.Array(Money), [-48_213, 7, 0])
      const second = yield* redactWithNewKey(Schema.Array(Money), [-48_213, 7, 0])
      const [large = 0, small = 0, zero] = numbersIn(first)

      assert.isTrue(large <= -10_000 && large >= -99_999)
      assert.isTrue(small >= 1 && small <= 9)
      assert.strictEqual(zero, 0)
      assert.notDeepEqual(first, second)
    })
  )

  it.effect("replaces a value the schema does not expect, whatever its shape", () =>
    Effect.gen(function* () {
      const wrongLiteral = yield* redactWithNewKey(Schema.Literal("fixed"), "SECRETVALUE")
      const wrongObject = yield* redactWithNewKey(Payee, ["SECRETVALUE"])
      const wrongArray = yield* redactWithNewKey(Schema.Array(Schema.Literal("a")), { k: "SECRETVALUE" })
      const noMember = yield* redactWithNewKey(Schema.Union([Schema.Literal("a"), Schema.Literal("b")]), "SECRETVALUE")
      const wrongNull = yield* redactWithNewKey(Schema.Null, "SECRETVALUE")
      const extra = yield* redactWithNewKey(Schema.Struct({ a: Schema.Literal("a") }), { a: "a", SECRETKEY: 12_345 })
      const longTuple = yield* redactWithNewKey(Schema.Tuple([Schema.Literal("a")]), ["a", "SECRETVALUE"])
      const wrongKind = yield* redactWithNewKey(Schema.Struct({ id: Schema.Finite.pipe(Privacy.id) }), { id: 42 })
      const text = toJson([wrongLiteral, wrongObject, wrongArray, noMember, wrongNull, extra, longTuple])

      assert.notInclude(text, "SECRET")
      assert.notInclude(text, "12345")
      assert.isTrue(toJson(longTuple).startsWith('["a",'))
      assert.notDeepEqual(wrongKind, { id: 42 })
    })
  )

  it.effect("walks enums, nulls, rest elements, keyed records and transformed values", () =>
    Effect.gen(function* () {
      const withRest = Schema.TupleWithRest(Schema.Tuple([Schema.Literal("head")]), [
        Schema.String,
        Schema.Literal("tail")
      ])

      const rested = yield* redactWithNewKey(withRest, ["head", "SECRETA", "SECRETB", "tail"])
      const colours = yield* redactWithNewKey(Schema.Array(Schema.Enum(Colour)), ["red", "SECRETC"])
      const nothing = yield* redactWithNewKey(Schema.NullOr(Schema.String), null)
      const byKind = yield* redactWithNewKey(Schema.Record(Schema.Literals(["food", "rent"]), Money), { food: 1200 })

      const bySecretKey = yield* redactWithNewKey(Schema.Record(Schema.String.pipe(Privacy.secret), Schema.Null), {
        SECRETD: null
      })

      const parsed = yield* redactWithNewKey(Schema.Struct({ total: Schema.FiniteFromString.pipe(Privacy.amount) }), {
        total: "98765"
      })

      const optional = yield* redactWithNewKey(Schema.OptionFromNullOr(Money), 31_337)
      const text = toJson([rested, colours, nothing, byKind, bySecretKey, parsed, optional])

      assert.notInclude(text, "SECRET")
      assert.notInclude(text, "98765")
      assert.notInclude(text, "31337")
      assert.isTrue(toJson(rested).startsWith('["head",'))
      assert.isTrue(toJson(rested).endsWith(',"tail"]'))
      assert.isTrue(toJson(colours).startsWith('["red",'))
      assert.isNull(nothing)
      assert.include(toJson(byKind), '"food":')
    })
  )

  it.effect("keys each report with its own HMAC-SHA-256 key made on the device", () =>
    Effect.gen(function* () {
      const key = yield* ReportKey.make

      assert.strictEqual(key.algorithm.name, "hmacSha256")
    })
  )
})
