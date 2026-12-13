import { Schema } from "effect"
import * as fc from "fast-check"
import * as Privacy from "./Privacy.ts"

export type Leaf =
  | "text"
  | "secret"
  | "id"
  | "amount"
  | "plainString"
  | "plainNumber"
  | "textThenChecked"
  | "public"
  | "literal"
  | "boolean"
  | "unknown"

export type Shape =
  | { readonly kind: "leaf"; readonly leaf: Leaf }
  | { readonly kind: "struct"; readonly fields: ReadonlyArray<Shape>; readonly present: ReadonlyArray<boolean> }
  | { readonly kind: "array"; readonly item: Shape; readonly count: number }
  | { readonly kind: "tuple"; readonly items: ReadonlyArray<Shape> }
  | { readonly kind: "record"; readonly item: Shape; readonly count: number }
  | { readonly kind: "union"; readonly members: ReadonlyArray<Shape>; readonly pick: number }
  | { readonly kind: "suspend"; readonly inner: Shape }

type Found = {
  readonly markerStrings: ReadonlyArray<string>
  readonly markerNumbers: ReadonlyArray<number>
  readonly publicStrings: ReadonlyArray<string>
}

export type Planted = Found & {
  readonly schema: Schema.Top
  readonly value: Schema.Json
  readonly next: number
}

const leaves: ReadonlyArray<Leaf> = [
  "text",
  "secret",
  "id",
  "amount",
  "plainString",
  "plainNumber",
  "textThenChecked",
  "public",
  "literal",
  "boolean",
  "unknown"
]

const structs = (shape: fc.Arbitrary<Shape>) =>
  fc.array(shape, { minLength: 1, maxLength: 4 }).chain((fields) =>
    fc.record({
      kind: fc.constant("struct" as const),
      fields: fc.constant(fields),
      present: fc.array(fc.boolean(), { minLength: fields.length, maxLength: fields.length })
    })
  )

const unions = (shape: fc.Arbitrary<Shape>) =>
  fc.array(shape, { minLength: 1, maxLength: 3 }).chain((members) =>
    fc.record({
      kind: fc.constant("union" as const),
      members: fc.constant(members),
      pick: fc.integer({ min: 0, max: members.length - 1 })
    })
  )

export const shapes: fc.Arbitrary<Shape> = fc.letrec<{ shape: Shape }>((tie) => ({
  shape: fc.oneof(
    { depthSize: "small" },
    fc.record({ kind: fc.constant("leaf" as const), leaf: fc.constantFrom(...leaves) }),
    structs(tie("shape")),
    fc.record({ kind: fc.constant("array" as const), item: tie("shape"), count: fc.integer({ min: 0, max: 3 }) }),
    fc.record({ kind: fc.constant("tuple" as const), items: fc.array(tie("shape"), { minLength: 1, maxLength: 3 }) }),
    fc.record({ kind: fc.constant("record" as const), item: tie("shape"), count: fc.integer({ min: 0, max: 3 }) }),
    unions(tie("shape")),
    fc.record({ kind: fc.constant("suspend" as const), inner: tie("shape") })
  )
})).shape

type Seed = { readonly salt: number; readonly counter: number }

const after = (seed: Seed, offset: number): Seed => ({ ...seed, counter: seed.counter + offset })

const markerString = (seed: Seed): string => `MK${String(seed.salt)}N${String(seed.counter)}K`

const markerNumber = (seed: Seed): number =>
  seed.counter % 2 === 0
    ? 1_000_000_000_000 + seed.salt * 10_000 + seed.counter
    : 1_000_000 + seed.counter + 0.123456789

const nothingFound: Found = { markerStrings: [], markerNumbers: [], publicStrings: [] }

const merge = (found: ReadonlyArray<Found>): Found => ({
  markerStrings: found.flatMap((each) => each.markerStrings),
  markerNumbers: found.flatMap((each) => each.markerNumbers),
  publicStrings: found.flatMap((each) => each.publicStrings)
})

const unplanted = (planted: {
  readonly schema: Schema.Top
  readonly value: Schema.Json
  readonly next: number
}): Planted => ({
  ...nothingFound,
  ...planted
})

const stringLeaf = (schema: Schema.Top, seed: Seed): Planted => ({
  ...unplanted({ schema, value: markerString(seed), next: seed.counter + 1 }),
  markerStrings: [markerString(seed)]
})

const numberLeaf = (schema: Schema.Top, seed: Seed): Planted => ({
  ...unplanted({ schema, value: markerNumber(seed), next: seed.counter + 1 }),
  markerNumbers: [markerNumber(seed)]
})

const publicLeaf = (seed: Seed): Planted => ({
  ...unplanted({
    schema: Schema.String.pipe(Privacy.public),
    value: `pub${String(seed.counter)}`,
    next: seed.counter + 1
  }),
  publicStrings: [`pub${String(seed.counter)}`]
})

const unknownLeaf = (seed: Seed): Planted => ({
  ...unplanted({
    schema: Schema.Unknown,
    value: { [markerString(seed)]: [markerString(after(seed, 1)), markerNumber(after(seed, 2)), true, null] },
    next: seed.counter + 3
  }),
  markerStrings: [markerString(seed), markerString(after(seed, 1))],
  markerNumbers: [markerNumber(after(seed, 2))]
})

const Money = Schema.Finite.pipe(Schema.brand("Money"), Privacy.amount)

const PayeeId = Schema.String.pipe(Schema.brand("PayeeId"), Privacy.id)

const leafOf = (leaf: Leaf, seed: Seed): Planted => {
  switch (leaf) {
    case "text":
      return stringLeaf(Schema.String.pipe(Privacy.text), seed)
    case "secret":
      return stringLeaf(Schema.String.pipe(Privacy.secret), seed)
    case "id":
      return stringLeaf(PayeeId, seed)
    case "amount":
      return numberLeaf(Money, seed)
    case "plainString":
      return stringLeaf(Schema.String, seed)
    case "plainNumber":
      return numberLeaf(Schema.Finite, seed)
    case "textThenChecked":
      return stringLeaf(Schema.String.pipe(Privacy.text).check(Schema.isMinLength(1)), seed)
    case "public":
      return publicLeaf(seed)
    case "literal":
      return unplanted({ schema: Schema.Literal("fixed"), value: "fixed", next: seed.counter })
    case "boolean":
      return unplanted({ schema: Schema.Boolean, value: seed.counter % 2 === 0, next: seed.counter })
    case "unknown":
      return unknownLeaf(seed)
  }
}

const nextAfter = (planted: ReadonlyArray<Planted>, seed: Seed): number => planted.at(-1)?.next ?? seed.counter

const plantAll = (children: ReadonlyArray<Shape>, seed: Seed): ReadonlyArray<Planted> =>
  children.reduce<ReadonlyArray<Planted>>(
    (planted, shape) => [...planted, plant(shape, { ...seed, counter: nextAfter(planted, seed) })],
    []
  )

const repeated = (shape: Shape, count: number): ReadonlyArray<Shape> => Array.from({ length: count }, () => shape)

const schemaOf = (shape: Shape): Schema.Top => plant(shape, { salt: 0, counter: 0 }).schema

const fieldName = (index: number): string => `f${String(index)}`

const struct = (shape: Extract<Shape, { kind: "struct" }>, seed: Seed): Planted => {
  const fields = plantAll(shape.fields, seed)
  const present = fields.filter((_, index) => shape.present[index] === true)

  return {
    ...merge(present),
    schema: Schema.Struct(
      Object.fromEntries(fields.map((field, index) => [fieldName(index), Schema.optionalKey(field.schema)]))
    ),
    value: Object.fromEntries(
      fields.flatMap((field, index) => (shape.present[index] === true ? [[fieldName(index), field.value]] : []))
    ),
    next: nextAfter(fields, seed)
  }
}

const array = (shape: Extract<Shape, { kind: "array" }>, seed: Seed): Planted => {
  const items = plantAll(repeated(shape.item, shape.count), seed)

  return {
    ...merge(items),
    schema: Schema.Array(schemaOf(shape.item)),
    value: items.map((item) => item.value),
    next: nextAfter(items, seed)
  }
}

const tuple = (shape: Extract<Shape, { kind: "tuple" }>, seed: Seed): Planted => {
  const items = plantAll(shape.items, seed)

  return {
    ...merge(items),
    schema: Schema.Tuple(items.map((item) => item.schema)),
    value: items.map((item) => item.value),
    next: nextAfter(items, seed)
  }
}

const record = (shape: Extract<Shape, { kind: "record" }>, seed: Seed): Planted => {
  const entries = plantAll(repeated(shape.item, shape.count), seed)
  const firstKey = { ...seed, counter: nextAfter(entries, seed) }
  const keys = entries.map((_, index) => markerString(after(firstKey, index)))

  return {
    ...merge([...entries, { ...nothingFound, markerStrings: keys }]),
    schema: Schema.Record(Schema.String, schemaOf(shape.item)),
    value: Object.fromEntries(entries.map((entry, index) => [markerString(after(firstKey, index)), entry.value])),
    next: firstKey.counter + keys.length
  }
}

const tagOf = (index: number): string => `T${String(index)}`

const union = (shape: Extract<Shape, { kind: "union" }>, seed: Seed): Planted => {
  const members = shape.members.map((member, index) => Schema.TaggedStruct(tagOf(index), { v: schemaOf(member) }))
  const picked = plant(shape.members[shape.pick] ?? { kind: "leaf", leaf: "literal" }, seed)

  return { ...picked, schema: Schema.Union(members), value: { _tag: tagOf(shape.pick), v: picked.value } }
}

const suspended = (shape: Extract<Shape, { kind: "suspend" }>, seed: Seed): Planted => {
  const inner = plant(shape.inner, seed)

  return { ...inner, schema: Schema.suspend(() => inner.schema) }
}

export const plant = (shape: Shape, seed: Seed): Planted => {
  switch (shape.kind) {
    case "leaf":
      return leafOf(shape.leaf, seed)
    case "struct":
      return struct(shape, seed)
    case "array":
      return array(shape, seed)
    case "tuple":
      return tuple(shape, seed)
    case "record":
      return record(shape, seed)
    case "union":
      return union(shape, seed)
    case "suspend":
      return suspended(shape, seed)
  }
}

export const cases = (runs: number): ReadonlyArray<Planted> =>
  fc.sample(
    fc
      .record({ shape: shapes, salt: fc.integer({ min: 1, max: 99_999 }) })
      .map(({ shape, salt }) => plant(shape, { salt, counter: 0 })),
    runs
  )
