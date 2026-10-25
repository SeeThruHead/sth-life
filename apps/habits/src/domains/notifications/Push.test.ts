import { assert, describe, it } from "@effect/vitest"
import { Schema } from "effect"
import { Day } from "@sth-life/kernel/Day.ts"
import {
  InvalidPushKeys,
  NoPushDevices,
  NoticeBody,
  NoticeTag,
  PushEndpoint,
  isGone,
  reminderTag,
  testNotice
} from "./Push.ts"

describe("Push", () => {
  it("a test notice says notifications work unless given its own words", () => {
    assert.match(testNotice(undefined).body, /Notifications are on/)
    assert.strictEqual(testNotice(NoticeBody.make("Hi")).body, "Hi")
    assert.strictEqual(testNotice(undefined).path, "/")
    assert.strictEqual(testNotice(undefined).tag, "test")
  })

  it("a reminder is tagged with its day and slot, so a repeat of it replaces the first", () => {
    const tag = reminderTag(Day.make("2026-10-18"), "afternoon")

    assert.strictEqual(tag, "reminder-2026-10-18-afternoon")
    assert.strictEqual(tag, reminderTag(Day.make("2026-10-18"), "afternoon"))
    assert.notStrictEqual(tag, reminderTag(Day.make("2026-10-18"), "evening"))
  })

  it("a tag fits the push Topic header: at most 32 URL-safe characters", () => {
    assert.isTrue(Schema.is(NoticeTag)("a".repeat(32)))
    assert.isFalse(Schema.is(NoticeTag)("a".repeat(33)))
    assert.isFalse(Schema.is(NoticeTag)(""))
    assert.isFalse(Schema.is(NoticeTag)("has space"))
  })

  it("a push service saying 404 or 410 means the device is gone", () => {
    assert.isTrue(isGone(404))
    assert.isTrue(isGone(410))
    assert.isFalse(isGone(201))
    assert.isFalse(isGone(429))
  })

  it("only https push endpoints are accepted", () => {
    assert.isTrue(Schema.is(PushEndpoint)("https://web.push.apple.com/abc"))
    assert.isFalse(Schema.is(PushEndpoint)("http://evil.example/abc"))
  })

  it("refusals explain what to do next", () => {
    assert.match(new NoPushDevices({}).message, /Settings/)
    assert.match(new InvalidPushKeys({}).message, /off and on again/)
  })
})
