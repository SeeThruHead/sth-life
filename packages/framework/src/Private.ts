import { Context, Effect, Schema, SchemaAST, SchemaIssue, SchemaTransformation } from "effect"

export const Hidden = Context.Reference<boolean>("sth-life/framework/Private/Hidden", { defaultValue: () => false })

export const hide = <A, E, R>(effect: Effect.Effect<A, E, R>): Effect.Effect<A, E, R> =>
  Effect.provideService(effect, Hidden, true)

export const show = <A, E, R>(effect: Effect.Effect<A, E, R>): Effect.Effect<A, E, R> =>
  Effect.provideService(effect, Hidden, false)

const key = "sth-life/framework/Private"

const placeholder = "hidden"

export const amount = <S extends Schema.Top>(schema: S) => schema.annotate({ [key]: "amount" })

export const name = <S extends Schema.Top>(schema: S) => schema.annotate({ [key]: "name" })

const hiddenOr = <A>(value: A) => Effect.map(Effect.service(Hidden), (hidden) => (hidden ? placeholder : value))

const notHidden = <A>(value: A | typeof placeholder) =>
  value === placeholder
    ? Effect.fail(new SchemaIssue.InvalidValue({ message: "An amount an agent couldn't see can't be read back" }))
    : Effect.succeed(value)

const privateAmount = (ast: SchemaAST.AST): SchemaAST.AST => {
  const schema = Schema.make<Schema.Top>(ast)

  return Schema.Union([schema, Schema.Literal(placeholder)]).pipe(
    Schema.decodeTo(
      Schema.toType(schema),
      SchemaTransformation.transformEffect({ decode: notHidden, encode: hiddenOr })
    )
  ).ast
}

const privateName = (ast: SchemaAST.AST): SchemaAST.AST => {
  const schema = Schema.make<Schema.Top>(ast)

  return schema.pipe(
    Schema.decodeTo(
      Schema.toType(schema),
      SchemaTransformation.transformEffect({ decode: Effect.succeed, encode: hiddenOr })
    )
  ).ast
}

const kindOf = SchemaAST.resolveAt<string>(key)

const sameKey = (from: SchemaAST.AST, to: SchemaAST.AST): SchemaAST.AST =>
  from.context?.isOptional === true ? Schema.optionalKey(Schema.make<Schema.Top>(to)).ast : to

const swap = (ast: SchemaAST.AST): SchemaAST.AST => {
  const kind = kindOf(ast)

  if (kind === "amount") return sameKey(ast, privateAmount(ast))

  if (kind === "name") return sameKey(ast, privateName(ast))

  return children(ast)
}

const children = (ast: SchemaAST.AST): SchemaAST.AST => {
  switch (ast._tag) {
    case "Objects":
      return new SchemaAST.Objects(
        ast.propertySignatures.map((property) => new SchemaAST.PropertySignature(property.name, swap(property.type))),
        ast.indexSignatures.map((index) => new SchemaAST.IndexSignature(index.parameter, swap(index.type))),
        ast.annotations,
        ast.checks,
        ast.encoding,
        ast.context,
        ast.encodingChecks
      )
    case "Arrays":
      return new SchemaAST.Arrays(
        ast.isMutable,
        ast.elements.map(swap),
        ast.rest.map(swap),
        ast.annotations,
        ast.checks,
        ast.encoding,
        ast.context,
        ast.encodingChecks
      )
    case "Union":
      return new SchemaAST.Union(
        ast.types.map(swap),
        ast.options,
        ast.annotations,
        ast.checks,
        ast.encoding,
        ast.context,
        ast.encodingChecks
      )
    case "Suspend":
      return new SchemaAST.Suspend(() => swap(ast.thunk()), ast.annotations, ast.checks, ast.encoding, ast.context)
    default:
      return ast
  }
}

export const forAgents = <S extends Schema.Top>(schema: S) =>
  Schema.make<Schema.Codec<S["Type"], unknown, S["DecodingServices"], S["EncodingServices"]>>(swap(schema.ast))
