import { assert, describe, it } from "@effect/vitest"
import { Option, Schema } from "effect"
import * as fc from "fast-check"
import { PayeeId } from "../../kernel/Ids.ts"
import {
  Answer,
  cleaned,
  closeNames,
  confirmed,
  existingPayee,
  searched,
  promptFor,
  suggestions
} from "./PayeeMatching.ts"
import type { PayeeUse } from "./PayeeMatching.ts"
import { Payee } from "./Transaction.ts"

const payee = (n: number, name: string, uses: number): PayeeUse => ({
  id: PayeeId.make(`01900000-0000-7000-8000-${String(400000000000 + n)}`),
  name: Payee.make(name),
  uses
})

const tim = payee(1, "Tim Hortons", 10)
const timStore = payee(2, "TIM HORTONS #1234", 3)
const timCoffee = payee(3, "Tim Hortons Coffee", 1)
const timmies = payee(4, "Timmies", 1)
const amazonCa = payee(5, "Amazon.ca", 4)
const amazon = payee(6, "AMAZON", 6)
const prime = payee(7, "Amazon Prime", 2)
const shell = payee(8, "Shell", 2)
const all = [tim, timStore, timCoffee, timmies, amazonCa, amazon, prime, shell]

const fair = (made: ReturnType<typeof suggestions>): boolean => {
  const named = made.flatMap((suggestion) => suggestion.merge)

  if (new Set(named).size !== named.length) return false

  return made.every((suggestion) => !suggestion.merge.includes(suggestion.keep))
}

describe("duplicate payees", () => {
  it("names are compared without case, store numbers, web endings or punctuation", () => {
    assert.strictEqual(cleaned("TIM HORTONS #1234"), "tim hortons")
    assert.strictEqual(cleaned("AMZN Mktp CA*2K3XY"), "amzn mktp ca")
    assert.strictEqual(cleaned("Amazon.ca"), "amazon")
    assert.strictEqual(cleaned("Shell 00123456"), "shell")
    assert.strictEqual(cleaned("#1234"), "")
  })

  it("a name that starts with all of a shorter one is close, unless the shorter one is tiny or they're the same", () => {
    assert.isTrue(closeNames("Tim Hortons Coffee", "Tim Hortons"))
    assert.isTrue(closeNames("Tim Hortons", "Tim Hortons Coffee"))
    assert.isFalse(closeNames("Tim Hortons", "TIM HORTONS #77"))
    assert.isFalse(closeNames("Bo's Bakery", "Bo"))
    assert.isFalse(closeNames("Timmies", "Tim Hortons"))
    assert.isFalse(closeNames("#1234", "Shell"))
  })

  it("the same cleaned name is certain, a close one is likely, and the most used name is the one kept", () => {
    assert.deepStrictEqual(suggestions(all), [
      { keep: tim.id, merge: [timStore.id], confidence: "certain" },
      { keep: amazon.id, merge: [amazonCa.id], confidence: "certain" },
      { keep: tim.id, merge: [timCoffee.id], confidence: "likely" },
      { keep: amazon.id, merge: [prime.id], confidence: "likely" }
    ])
    assert.deepStrictEqual(suggestions([shell, timmies, payee(9, "#1234", 1), payee(10, "#999", 1)]), [])
  })

  it("no payee is ever suggested twice, and the one kept is never also merged", () => {
    const name = fc.constantFrom(
      "Tim Hortons",
      "TIM HORTONS #12",
      "Tim Hortons Coffee",
      "Amazon",
      "Amazon.ca",
      "Amazon Prime",
      "Shell",
      "Shell Gas",
      "#55"
    )

    fc.assert(
      fc.property(fc.array(fc.tuple(name, fc.nat(20)), { maxLength: 12 }), (entries) => {
        const given = entries.map(([text, uses], index) => payee(index, text, uses))

        return fair(suggestions(given))
      })
    )
  })

  it("the likely ones are asked about by name, and only answers about what was asked are taken", () => {
    const likely = suggestions(all).filter((suggestion) => suggestion.confidence === "likely")
    const prompt = promptFor(likely, all)
    assert.include(prompt, `keep ${tim.id} "Tim Hortons"; maybe the same: ${timCoffee.id} "Tim Hortons Coffee"`)
    assert.include(prompt, "Answer only with JSON")
    assert.include(
      promptFor(
        [{ keep: shell.id, merge: [PayeeId.make("01900000-0000-7000-8000-999999999999")], confidence: "likely" }],
        [shell]
      ),
      '01900000-0000-7000-8000-999999999999 "01900000-0000-7000-8000-999999999999"'
    )

    const answer = Schema.decodeSync(Answer)({
      groups: [
        { keep: tim.id, merge: [timCoffee.id, shell.id] },
        { keep: amazon.id, merge: [shell.id] },
        { keep: shell.id, merge: [prime.id] }
      ]
    })

    assert.deepStrictEqual(confirmed(answer, likely), [{ keep: tim.id, merge: [timCoffee.id], confidence: "certain" }])
  })

  it("a search keeps the payees whose name contains it, ignoring case and spaces around it", () => {
    const payees = [{ name: "Costco" }, { name: "Apartment rent" }, { name: "Cost Plus" }]
    assert.deepStrictEqual(
      searched(payees, " COST ").map((entry) => entry.name),
      ["Costco", "Cost Plus"]
    )
    assert.deepStrictEqual(searched(payees, ""), payees)
  })

  it("a payee already exists when another one's name matches ignoring case, punctuation and store numbers", () => {
    const costco = { id: "c", name: "Costco" }
    const payees = [costco, { id: "r", name: "Apartment rent" }]
    assert.deepStrictEqual(existingPayee(payees, "COSTCO #1234", null), Option.some(costco))
    assert.deepStrictEqual(existingPayee(payees, "Cost Plus", null), Option.none())
    assert.deepStrictEqual(existingPayee(payees, "costco", "c"), Option.none())
  })
})
