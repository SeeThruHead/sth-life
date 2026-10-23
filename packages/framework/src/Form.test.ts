import { assert, describe, it } from "@effect/vitest"
import { Option, Schema } from "effect"
import * as Form from "./Form.ts"

const Name = Schema.Trim.pipe(
  Schema.decodeTo(
    Schema.String.check(
      Schema.isNonEmpty({ message: "Enter a name" }),
      Schema.isMaxLength(5, { message: "Use 5 characters or fewer" })
    )
  )
)

const Code = Schema.String.check(
  Schema.isMinLength(2, { message: "Use at least 2 characters" }),
  Schema.isPattern(/^[a-z]*$/, { message: "Use lowercase letters" })
)

const Unlabelled = Schema.String.check(Schema.isMaxLength(1))

const form = Form.make({ name: Name, code: Code })

describe("Form", () => {
  it("a field reports the message of the first check it fails, in the order the schema lists them", () => {
    assert.deepStrictEqual(Form.messages(Name, "   "), ["Enter a name"])
    assert.deepStrictEqual(Form.messages(Name, " Robins "), ["Use 5 characters or fewer"])
    assert.deepStrictEqual(Form.messages(Code, "A"), ["Use at least 2 characters"])
    assert.deepStrictEqual(Form.messages(Code, "AB"), ["Use lowercase letters"])
    assert.deepStrictEqual(Form.messages(Name, " Ash "), [])
  })

  it("a check without a message shows a plain prompt, never the schema's developer text", () => {
    assert.deepStrictEqual(Form.messages(Unlabelled, "too long"), [Form.unlabelled])
    assert.deepStrictEqual(Form.messages(Schema.Literals(["sky", "clay"]), "red"), [Form.unlabelled])
    assert.deepStrictEqual(
      Form.messages(Schema.Literals(["sky", "clay"]).annotate({ message: "Pick a colour" }), "red"),
      ["Pick a colour"]
    )
  })

  it("a field whose text decodes into a structure finds the messages inside it", () => {
    const Pair = Schema.fromJsonString(
      Schema.Struct({ a: Schema.String.check(Schema.isNonEmpty({ message: "Fill in a" })) })
    )

    assert.deepStrictEqual(Form.messages(Pair, `{"a":""}`), ["Fill in a"])
    assert.deepStrictEqual(Form.messages(Pair, "{"), [Form.unlabelled])
  })

  it("typing into an untouched field does not judge it; leaving it does, and from then on every edit is checked", () => {
    const typed = form.edit(form.blank, "code", "A")
    assert.deepStrictEqual(typed.code, Form.filled("A"))
    assert.deepStrictEqual(Form.errors(typed.code), [])

    const left = form.leave(typed, "code")
    assert.deepStrictEqual(Form.errors(left.code), ["Use at least 2 characters"])

    const fixed = form.edit(left, "code", "ab")
    assert.deepStrictEqual(fixed.code, { _tag: "Valid", value: "ab" })
    assert.deepStrictEqual(form.leave(form.blank, "name"), form.blank)
  })

  it("submit checks every field and decodes the values only when all of them pass", () => {
    const empty = form.submit(form.blank)
    assert.deepStrictEqual(Form.errors(empty.draft.name), ["Enter a name"])
    assert.deepStrictEqual(Form.errors(empty.draft.code), ["Use at least 2 characters"])
    assert.isTrue(Option.isNone(empty.values))

    const draft = { ...form.edit(form.edit(form.blank, "name", " Ash "), "code", "ab"), note: "kept" }
    const sent = form.submit(draft)
    assert.deepStrictEqual(sent.values, Option.some({ name: "Ash", code: "ab" }))
    assert.strictEqual(sent.draft.note, "kept")
  })

  it("the field state is a schema, so it can live in a model that is stored or sent", () => {
    assert.isTrue(Schema.is(Form.Text)(Form.blank))
    assert.isTrue(Schema.is(Form.Text)({ _tag: "Invalid", value: "", errors: ["Enter a name"] }))
  })
})
