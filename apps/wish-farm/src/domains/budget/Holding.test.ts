import { assert, describe, it } from "@effect/vitest"
import { destinationOf, heldOf } from "./Holding.ts"

const tablet = { wishName: "Tablet", categoryId: "c-tablet" }
const fhsa = { wishName: "FHSA 2026", categoryId: "c-fhsa" }
const kayak = { wishName: "Kayak", categoryId: "c-kayak" }

describe("holding part of the treat for a reward week", () => {
  it("never holds more than the treat has, nor less than nothing", () => {
    assert.deepStrictEqual([heldOf(10000, 25000), heldOf(10000, 6000), heldOf(10000, -500)], [10000, 6000, 0])
  })

  it("a perfect week goes to the treat funded now, a missed one to the saving, and back to the treat when there's no saving", () => {
    assert.deepStrictEqual(
      [
        destinationOf(true, { treat: kayak, saving: fhsa }, tablet),
        destinationOf(true, { treat: undefined, saving: fhsa }, tablet),
        destinationOf(false, { treat: kayak, saving: fhsa }, tablet),
        destinationOf(false, { treat: kayak, saving: undefined }, tablet)
      ],
      [
        { to: "treat", ...kayak },
        { to: "treat", ...tablet },
        { to: "saving", ...fhsa },
        { to: "treat", ...kayak }
      ]
    )
  })
})
