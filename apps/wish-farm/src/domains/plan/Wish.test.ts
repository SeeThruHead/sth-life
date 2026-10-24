import { describe, expect, it } from "@effect/vitest"
import { Schema } from "effect"
import * as Form from "@sth-life/framework/Form.ts"
import { WishId } from "../../kernel/Ids.ts"
import { Priority, WishName, WishNotFound } from "./Wish.ts"

describe("wishes", () => {
  it("a wish has a short trimmed name and a priority from 1", () => {
    expect(Form.messages(WishName, "")).toEqual(["Name the wish"])
    expect(Form.messages(WishName, " Tablet")).toEqual(["Remove the spaces at the start and end"])
    expect(Schema.is(Priority)(0)).toBe(false)
    expect(Schema.is(Priority)(1)).toBe(true)
  })

  it("an unknown wish says so in plain words", () => {
    expect(new WishNotFound({ wishId: WishId.make("01900000-0000-7000-8000-000000000009") }).message).toBe(
      "That wish isn't on the list"
    )
  })
})
