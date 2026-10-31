import { describe, expect, it } from "vitest"
import { Option } from "effect"
import { AccountName } from "../../../domains/configuration/Account.ts"
import { dollars } from "../../../kernel/Money.ts"
import { accountId } from "../../sample/accounts.ts"
import { Message, OutMessage, initial, update } from "./update.ts"
import type { Model, Return } from "./update.ts"

const run = (messages: ReadonlyArray<Message>, model: Model = initial): Return =>
  messages.reduce<Return>((state, message) => update(state.model, message), { model })

describe("shell", () => {
  it("choosing a page asks to go there, and account groups fold and unfold", () => {
    const destination = { _tag: "Account" as const, accountId: accountId(1) }
    expect(run([Message.Chose({ destination })]).outMessage).toEqual(OutMessage.Navigate({ destination }))
    const folded = run([Message.ToggledGroup({ group: "cash" })]).model
    expect(folded.collapsed).toEqual(["cash"])
    expect(run([Message.ToggledGroup({ group: "cash" })], folded).model.collapsed).toEqual([])
  })

  it("adding an account needs a name and a balance, which may be negative, and closing forgets the draft", () => {
    const open = run([Message.OpenedAddAccount()]).model
    const blank = run([Message.SubmittedAccount()], open)
    expect(blank.outMessage).toBeUndefined()
    expect(Option.map(blank.model.adding, (draft) => draft.name._tag)).toEqual(Option.some("Invalid"))
    const typed = run(
      [
        Message.ChangedName({ text: " Visa " }),
        Message.LeftName(),
        Message.ChangedBalance({ text: "-1,200" }),
        Message.LeftBalance(),
        Message.ChoseType({ type: "credit_card" }),
        Message.SubmittedAccount()
      ],
      blank.model
    )
    expect(typed.outMessage).toEqual(
      OutMessage.AddAccount({ name: AccountName.make("Visa"), balance: dollars(-1200), type: "credit_card" })
    )
    expect(typed.model.adding).toEqual(Option.none())
    expect(run([Message.ClosedAddAccount()], open).model).toEqual(initial)
    expect(run([Message.SubmittedAccount(), Message.ChangedName({ text: "x" }), Message.Focused()]).model).toEqual(
      initial
    )
  })
})
