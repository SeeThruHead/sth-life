import { assert, describe, it } from "@effect/vitest"
import { Effect, Exit, Schema } from "effect"
import * as Private from "./Private.ts"

const Amount = Private.amount(Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)).pipe(Schema.brand("Amount")))
const Name = Private.name(Schema.String.check(Schema.isNonEmpty()))
const Line = Schema.Struct({ name: Name, cost: Amount, note: Schema.String })

const Answer = Schema.Struct({
  lines: Schema.Array(Line),
  total: Schema.NullOr(Amount),
  kind: Schema.Union([
    Schema.TaggedStruct("Fixed", { amount: Amount }),
    Schema.TaggedStruct("Open", { label: Schema.String })
  ])
})

const ForAgents = Private.forAgents(Answer)

type Tree = { readonly cost: number; readonly children: ReadonlyArray<Tree> }

const Tree: Schema.Codec<Tree> = Schema.Struct({
  cost: Amount,
  children: Schema.Array(Schema.suspend((): Schema.Codec<Tree> => Tree))
})

const answer = Schema.decodeSync(Answer)({
  lines: [{ name: "Mac mini", cost: 110000, note: "desk" }],
  total: 110000,
  kind: { _tag: "Fixed", amount: 500 }
})

const advertised = (schema: Schema.Top) => JSON.stringify(Schema.toJsonSchemaDocument(schema))

describe("Private", () => {
  it.effect("an agent's answer shows amounts and names unless the person hides them", () =>
    Effect.gen(function* () {
      const shown = yield* Schema.encodeEffect(ForAgents)(answer)
      const hidden = yield* Schema.encodeEffect(ForAgents)(answer).pipe(Private.hide)

      assert.deepStrictEqual(shown, {
        lines: [{ name: "Mac mini", cost: 110000, note: "desk" }],
        total: 110000,
        kind: { _tag: "Fixed", amount: 500 }
      })
      assert.deepStrictEqual(hidden, {
        lines: [{ name: "hidden", cost: "hidden", note: "desk" }],
        total: "hidden",
        kind: { _tag: "Fixed", amount: "hidden" }
      })
    })
  )

  it.effect("work inside a hidden request still stores the real values", () =>
    Effect.gen(function* () {
      const stored = yield* Schema.encodeEffect(ForAgents)(answer).pipe(Private.show, Private.hide)

      assert.include(JSON.stringify(stored), '"cost":110000')
    })
  )

  it.effect("optional amounts, records, tuples and recursive schemas hide too", () =>
    Effect.gen(function* () {
      const Extras = Private.forAgents(
        Schema.Struct({
          tip: Schema.optionalKey(Amount),
          byMonth: Schema.Record(Schema.String, Amount),
          pair: Schema.Tuple([Name, Amount]),
          tree: Tree
        })
      )

      const value = {
        byMonth: { "2026-10": 5 },
        pair: ["Rent", 1] as const,
        tree: { cost: 3, children: [{ cost: 4, children: [] }] }
      }

      const hidden = yield* Schema.encodeUnknownEffect(Extras)(value).pipe(Private.hide)

      assert.deepStrictEqual(hidden, {
        byMonth: { "2026-10": "hidden" },
        pair: ["hidden", "hidden"],
        tree: { cost: "hidden", children: [{ cost: "hidden", children: [] }] }
      })
      const hiddenWithTip = yield* Schema.encodeUnknownEffect(Extras)({ ...value, tip: 2 }).pipe(Private.hide)
      assert.deepStrictEqual(hiddenWithTip, {
        tip: "hidden",
        byMonth: { "2026-10": "hidden" },
        pair: ["hidden", "hidden"],
        tree: { cost: "hidden", children: [{ cost: "hidden", children: [] }] }
      })
    })
  )

  it("the schemas the browser and the event log use are unchanged", () => {
    assert.strictEqual(Schema.encodeSync(Answer)(answer).total, 110000)
    assert.strictEqual(Private.forAgents(Schema.String).ast, Schema.String.ast)
  })

  it("an agent's answer never decodes hidden, and a name may be the word hidden", () => {
    const decodeAmount = Schema.decodeUnknownExit(Private.forAgents(Amount))

    assert.isTrue(Exit.isFailure(decodeAmount("hidden")))
    assert.isTrue(Exit.isSuccess(decodeAmount(5)))
    assert.isTrue(Exit.isSuccess(Schema.decodeExit(Private.forAgents(Name))("hidden")))
  })

  it("a tool's advertised output allows hidden where an amount goes", () => {
    assert.include(advertised(ForAgents), '"hidden"')
    assert.notInclude(advertised(Answer), '"hidden"')
  })
})
