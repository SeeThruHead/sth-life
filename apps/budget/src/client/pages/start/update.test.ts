import { assert, describe, it } from "@effect/vitest"
import { BudgetName } from "../../../domains/configuration/Budget.ts"
import { Message, OutMessage, initial, update } from "./update.ts"

describe("starting a budget", () => {
  it("asks for a name before it creates anything", () => {
    const empty = update(initial, Message.Submitted())

    assert.isUndefined(empty.outMessage)
    assert.strictEqual(empty.model.name._tag, "Invalid")
  })

  it("creates the budget with the trimmed name, and shows it's working until it's settled", () => {
    const typed = update(update(initial, Message.ChangedName({ name: " Household " })).model, Message.LeftName()).model
    const created = update(typed, Message.Submitted())

    assert.deepStrictEqual(created.outMessage, OutMessage.CreateBudget({ name: BudgetName.make("Household") }))
    assert.isTrue(created.model.creating)
    assert.isFalse(update(created.model, Message.Settled()).model.creating)
  })

  it("connects YNAB with the pasted token, and asks for one when none was pasted", () => {
    const empty = update(initial, Message.PressedConnectYnab())
    assert.isUndefined(empty.outMessage)
    assert.strictEqual(empty.model.ynabToken._tag, "Invalid")

    const typed = update(update(initial, Message.ChangedYnabToken({ token: " abc " })).model, Message.LeftYnabToken())
    const connected = update(typed.model, Message.PressedConnectYnab())

    assert.deepStrictEqual(connected.outMessage, OutMessage.ConnectYnab({ token: "abc" }))
    assert.isTrue(connected.model.ynabWorking)
    assert.strictEqual(connected.model.ynabToken.value, "")
  })

  it("starts the YNAB copy and shows it's working until it's settled", () => {
    const started = update(initial, Message.PressedStartCopy())

    assert.deepStrictEqual(started.outMessage, OutMessage.StartYnabCopy())
    assert.isTrue(started.model.ynabWorking)
    assert.isFalse(update(started.model, Message.Settled()).model.ynabWorking)
  })
})
