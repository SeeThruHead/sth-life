import { Array, Option, Record, Result, Schema, SchemaIssue } from "effect"

export const Text = Schema.Union([
  Schema.TaggedStruct("NotValidated", { value: Schema.String }),
  Schema.TaggedStruct("Valid", { value: Schema.String }),
  Schema.TaggedStruct("Invalid", { value: Schema.String, errors: Schema.NonEmptyArray(Schema.String) })
])

export type Text = typeof Text.Type

export type Rule = Schema.Codec<unknown, string>

export type Rules<R> = { readonly [K in keyof R]: Rule }

export type Fields<R> = { readonly [K in keyof R & string]: Text }

export type Values<R extends Rules<R>> = Schema.Struct<R>["Type"]

export const unlabelled = "Check this value"

const textOf = (value: unknown): Option.Option<string> =>
  typeof value === "string" ? Option.some(value) : Option.none()

const labelOf = (annotations: { readonly [key: string]: unknown } | undefined): Option.Option<string> =>
  textOf(annotations?.["message"])

const ownLabel = (issue: SchemaIssue.Issue): Option.Option<string> => {
  if (issue._tag === "Filter") return labelOf(issue.filter.annotations)
  if (issue._tag === "Pointer") return Option.none()
  if ("ast" in issue) return labelOf(issue.ast.annotations)

  return labelOf(issue.annotations)
}

const nested = (issue: SchemaIssue.Issue): ReadonlyArray<SchemaIssue.Issue> => {
  if (issue._tag === "Filter") return []
  if ("issues" in issue) return issue.issues
  if ("issue" in issue) return [issue.issue]

  return []
}

const labels = (issue: SchemaIssue.Issue): ReadonlyArray<string> =>
  Option.match(ownLabel(issue), {
    onSome: (label) => [label],
    onNone: () =>
      Array.match(nested(issue), {
        onEmpty: () => [unlabelled],
        onNonEmpty: (children) => children.flatMap(labels)
      })
  })

const notValidated = (value: string): Text => ({ _tag: "NotValidated", value })

const valid = (value: string): Text => ({ _tag: "Valid", value })

const invalid = (value: string, errors: Array.NonEmptyReadonlyArray<string>): Text => ({
  _tag: "Invalid",
  value,
  errors
})

export const blank: Text = notValidated("")

export const filled = notValidated

export const errors = (field: Text): ReadonlyArray<string> => (field._tag === "Invalid" ? field.errors : [])

export const messages = (rule: Rule, value: string): ReadonlyArray<string> =>
  Result.match(Schema.decodeResult(rule)(value, { errors: "all" }), {
    onSuccess: () => [],
    onFailure: (error) => Array.dedupe(labels(error.issue))
  })

export const validate =
  (rule: Rule) =>
  (value: string): Text =>
    Array.match(messages(rule, value), {
      onEmpty: () => valid(value),
      onNonEmpty: (found) => invalid(value, found)
    })

export const edit =
  (rule: Rule) =>
  (field: Text, value: string): Text =>
    field._tag === "NotValidated" ? notValidated(value) : validate(rule)(value)

export const leave =
  (rule: Rule) =>
  (field: Text): Text =>
    field.value === "" ? field : validate(rule)(field.value)

export type Form<R extends Rules<R>> = {
  readonly blank: Fields<R>
  readonly edit: <D extends Fields<R>>(draft: D, key: keyof R & string, value: string) => D
  readonly leave: <D extends Fields<R>>(draft: D, key: keyof R & string) => D
  readonly submit: <D extends Fields<R>>(draft: D) => { readonly draft: D; readonly values: Option.Option<Values<R>> }
}

export const make = <R extends Rules<R>>(rules: R): Form<R> => {
  const keys = Record.keys<keyof R & string, Rule>(rules)
  const struct = Schema.Struct(rules)
  const decode = Schema.decodeUnknownResult(struct)

  return {
    blank: Record.map<keyof R & string, Rule, Text>(rules, () => blank),
    edit: (draft, key, value) => ({ ...draft, [key]: edit(rules[key])(draft[key], value) }),
    leave: (draft, key) => ({ ...draft, [key]: leave(rules[key])(draft[key]) }),
    submit: (draft) => ({
      draft: keys.reduce((checked, key) => ({ ...checked, [key]: validate(rules[key])(draft[key].value) }), draft),
      values: Result.getSuccess(decode(Record.map<keyof R & string, Rule, string>(rules, (_, key) => draft[key].value)))
    })
  }
}
