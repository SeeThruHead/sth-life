import { Array, Option, Schema, SchemaAST } from "effect"

export const Privacy = Schema.TaggedUnion({
  Public: {},
  Private: { fake: Schema.Literals(["text", "amount", "id"]) },
  Secret: {}
})

export type Privacy = typeof Privacy.Type

export type Fake = Extract<Privacy, { readonly _tag: "Private" }>["fake"]

const key = "sth-life/bug-report/Privacy"

const annotated =
  (privacy: Privacy) =>
  <S extends Schema.Top>(schema: S) =>
    schema.annotate({ [key]: privacy })

const shown = annotated(Privacy.cases.Public.make({}))

export { shown as public }

export const secret = annotated(Privacy.cases.Secret.make({}))

export const text = annotated(Privacy.cases.Private.make({ fake: "text" }))

export const amount = annotated(Privacy.cases.Private.make({ fake: "amount" }))

export const id = annotated(Privacy.cases.Private.make({ fake: "id" }))

const isPrivacy = Schema.is(Privacy)

const annotationLayers = (ast: SchemaAST.AST) => [
  ast.annotations?.[key],
  ...(ast.checks ?? []).map((check) => check.annotations?.[key])
]

export const of = (ast: SchemaAST.AST): Option.Option<Privacy> => Array.findLast(annotationLayers(ast), isPrivacy)
