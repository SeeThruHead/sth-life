import { describe, expect, it } from "vitest"
import { Option, Schema } from "effect"
import * as Form from "../../Form.ts"
import * as Auth from "./update.ts"

describe("sign in form", () => {
  it("validates credentials, normalizes submitted names, and prevents duplicate submission", () => {
    const empty = Auth.update(Auth.initial, Auth.Message.Submitted()).model
    expect(Form.errors(empty.username)).toEqual(["Enter a username"])
    expect(Form.errors(empty.password)).toEqual(["Enter a password"])
    expect(Form.errors(empty.displayName)).toEqual([])
    const username = Auth.update(Auth.initial, Auth.Message.ChangedUsername({ value: " SHANE " })).model
    expect(Form.errors(Auth.update(username, Auth.Message.Submitted()).model.password)).toEqual(["Enter a password"])
    const odd = Auth.update(Auth.initial, Auth.Message.ChangedUsername({ value: "a!" })).model
    expect(Form.errors(Auth.update(odd, Auth.Message.LeftUsername()).model.username)).toEqual([
      "3 to 32 characters: lowercase letters, digits, dot, dash or underscore"
    ])
    const long = Auth.update(Auth.initial, Auth.Message.ChangedPassword({ value: "p".repeat(201) })).model
    expect(Form.errors(Auth.update(long, Auth.Message.LeftPassword()).model.password)).toEqual([
      "Use 200 characters or fewer"
    ])
    const password = Auth.update(username, Auth.Message.ChangedPassword({ value: " secret " })).model
    const login = Auth.update(password, Auth.Message.Submitted())
    expect(login.outMessage).toEqual(
      Auth.OutMessage.Submit({ mode: "login", username: "shane", password: " secret ", displayName: "" })
    )
    expect(login.model.busy).toBe(true)
    expect(Auth.update(login.model, Auth.Message.Submitted())).toEqual({ model: login.model })
    const signup = Auth.update(password, Auth.Message.ChoseMode({ mode: "signup" })).model
    expect(Form.errors(Auth.update(signup, Auth.Message.Submitted()).model.displayName)).toEqual(["Enter your name"])
    const unnamed = Auth.update(signup, Auth.Message.ChangedDisplayName({ value: "n".repeat(121) })).model
    expect(Form.errors(Auth.update(unnamed, Auth.Message.LeftDisplayName()).model.displayName)).toEqual([
      "Use 120 characters or fewer"
    ])
    const named = Auth.update(signup, Auth.Message.ChangedDisplayName({ value: " Shane " })).model
    expect(Auth.update(named, Auth.Message.Submitted()).outMessage).toEqual(
      Auth.OutMessage.Submit({ mode: "signup", username: "shane", password: " secret ", displayName: "Shane" })
    )
    expect(Form.errors(Auth.update(named, Auth.Message.LeftDisplayName()).model.displayName)).toEqual([])
    const failed = Auth.update(login.model, Auth.Message.Failed({ error: "Denied" })).model
    expect(failed.busy).toBe(false)
    expect(Option.getOrThrow(failed.failure)).toBe("Denied")
    expect(Option.isNone(Auth.update(failed, Auth.Message.ChangedUsername({ value: "other" })).model.failure)).toBe(
      true
    )
  })

  it("log in and sign up are the two modes", () => {
    expect(Schema.is(Auth.Mode)("login")).toBe(true)
    expect(Schema.is(Auth.Mode)("signup")).toBe(true)
    expect(Schema.is(Auth.Mode)("")).toBe(false)
  })
})
