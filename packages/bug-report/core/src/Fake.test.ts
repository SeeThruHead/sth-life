import { assert, describe, it } from "@effect/vitest"
import * as Fake from "./Fake.ts"

const digest = Uint8Array.from({ length: 32 }, (_, index) => (index * 37 + 11) % 256)

const otherDigest = Uint8Array.from({ length: 32 }, (_, index) => (index * 53 + 200) % 256)

describe("fakes", () => {
  it("shorten text to the power of two at or below its length, so no fake is longer than what it replaces", () => {
    assert.strictEqual(Fake.text(digest, ""), "")
    assert.strictEqual(Fake.text(digest, "a").length, 1)
    assert.strictEqual(Fake.text(digest, "abcdefg").length, 4)
    assert.strictEqual(Fake.text(digest, "x".repeat(100)).length, 64)
    assert.match(Fake.text(digest, "x".repeat(100)), /^[a-z]+$/)
    assert.strictEqual(Fake.text(new Uint8Array(), "abcd").length, 4)
  })

  it("give keys at least eight letters so short keys stay apart", () => {
    assert.strictEqual(Fake.key(digest, "a").length, 8)
    assert.strictEqual(Fake.key(digest, "y".repeat(20)).length, 16)
  })

  it("keep an amount's sign, number of whole digits and whether it has cents", () => {
    const negative = Fake.amount(digest, -48_213)
    const withCents = Fake.amount(digest, 1234.5)
    const belowOne = Fake.amount(digest, -0.25)

    assert.isTrue(negative <= -10_000 && negative >= -99_999 && Number.isInteger(negative))
    assert.isTrue(withCents >= 1000 && withCents < 10_000 && !Number.isInteger(withCents))
    assert.isTrue(belowOne < 0 && belowOne > -1)
    assert.strictEqual(Fake.amount(digest, 0), 0)
    assert.notStrictEqual(Fake.amount(digest, 5_000), Fake.amount(otherDigest, 5_000))
  })

  it("make ids shaped like UUIDv7 so they still decode where a UUID is expected", () => {
    assert.match(Fake.id(digest), /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  })

  it("flip every boolean in a report the same way", () => {
    assert.strictEqual(Fake.flip(digest, true), !Fake.flip(digest, false))
    assert.notStrictEqual(Fake.flip(digest, true), Fake.flip(otherDigest, true))
  })
})
