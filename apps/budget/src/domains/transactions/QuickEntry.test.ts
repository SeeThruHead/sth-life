import { assert, describe, it } from "@effect/vitest"
import { Option, Schema } from "effect"
import { Day } from "@sth-life/kernel/Day.ts"
import { AccountId, CategoryId, PayeeId, TransactionId } from "../../kernel/Ids.ts"
import { dollars } from "../../kernel/Money.ts"
import {
  Domain,
  DomainInput,
  Emoji,
  SiteImage,
  guessedSite,
  hueOf,
  iconCandidates,
  initials,
  latestOf,
  lookOf,
  nextPin,
  searched,
  siteImageOf,
  tileLimit,
  tilesOf
} from "./QuickEntry.ts"
import type { QuickPayee } from "./QuickEntry.ts"
import { Memo, Payee } from "./Transaction.ts"
import type { Assignment, Transaction } from "./Transaction.ts"

const chequing = AccountId.make("01900000-0000-7000-8000-000000000001")
const visa = AccountId.make("01900000-0000-7000-8000-000000000002")
const groceries = CategoryId.make("01900000-0000-7000-8000-000000000003")
const payeeId = (index: number) => PayeeId.make(`01900000-0000-7000-8000-0000000002${String(index).padStart(2, "0")}`)

const payee = (index: number, name: string, extra: Partial<QuickPayee> = {}): QuickPayee => ({
  id: payeeId(index),
  name: Payee.make(name),
  pinned: null,
  icon: null,
  ...extra
})

const spent = (
  index: number,
  name: string,
  date: string,
  assignment: Assignment = { _tag: "Category", categoryId: groceries },
  accountId = chequing
): Transaction => ({
  id: TransactionId.make(`01900000-0000-7000-8000-0000000003${String(index).padStart(2, "0")}`),
  accountId,
  date: Day.make(date),
  payee: Payee.make(name),
  assignment,
  memo: Memo.make(""),
  amount: dollars(-10 - index),
  cleared: "cleared",
  flag: "none"
})

const image = SiteImage.make("data:image/png;base64,iVBORw0KGgo=")
const today = Day.make("2026-11-01")

describe("a payee's website", () => {
  it("is read from what's typed: any case, a full address or www, down to the domain", () => {
    const decode = Schema.decodeUnknownOption(DomainInput)
    const read = (text: string) => decode(text)
    assert.deepStrictEqual(
      ["  Loblaws.ca ", "https://www.loblaws.ca/en/stores?x=1", "http://amazon.ca#top"].map(read),
      [
        Option.some(Domain.make("loblaws.ca")),
        Option.some(Domain.make("loblaws.ca")),
        Option.some(Domain.make("amazon.ca"))
      ]
    )
    assert.deepStrictEqual(["", "loblaws", "a b.ca"].map(read), [Option.none(), Option.none(), Option.none()])
    assert.strictEqual(Schema.encodeSync(DomainInput)(Domain.make("loblaws.ca")), "loblaws.ca")
  })

  it("is guessed for well known payees, however YNAB spelled them", () => {
    assert.deepStrictEqual(
      ["Loblaws", "LOBLAWS #1234", "Uber Eats", "Shoppers Drug Mart", "Corner Store"].map(guessedSite),
      [
        Option.some(Domain.make("loblaws.ca")),
        Option.some(Domain.make("loblaws.ca")),
        Option.some(Domain.make("ubereats.com")),
        Option.some(Domain.make("shoppersdrugmart.ca")),
        Option.none()
      ]
    )
  })
})

describe("a payee's look", () => {
  it("is two initials on a colour that stays the same for the name", () => {
    assert.deepStrictEqual(["Corner Store", "costco", "x", "#12"].map(initials), ["CS", "CO", "X", "#1"])
    assert.strictEqual(hueOf("Corner Store"), hueOf("Corner Store"))
    assert.isTrue(["a", "Corner Store", "Zehrs Markets"].every((name) => hueOf(name) >= 0 && hueOf(name) < 360))
  })

  it("is the chosen emoji, else the website's icon once fetched, else the initials", () => {
    const images = [{ domain: Domain.make("loblaws.ca"), image }]

    const looks = [
      payee(1, "Loblaws", { icon: { _tag: "Emoji", emoji: Emoji.make("🛒") } }),
      payee(2, "Loblaws"),
      payee(3, "My grocer", { icon: { _tag: "Site", domain: Domain.make("loblaws.ca") } }),
      payee(4, "Costco"),
      payee(5, "Corner Store"),
      payee(6, "Bakery", { icon: { _tag: "Site", domain: Domain.make("bakery.ca") } })
    ].map((entry) => lookOf(entry, images))

    assert.deepStrictEqual(
      looks.map((look) => look._tag),
      ["Emoji", "Image", "Image", "Initials", "Initials", "Initials"]
    )
  })
})

describe("the quick entry grid", () => {
  it("puts pinned payees first in pin order, then the most used of the last 90 days, without transfers", () => {
    const payees = [
      payee(1, "Loblaws"),
      payee(2, "Costco", { pinned: 2 }),
      payee(3, "Rent", { pinned: 1 }),
      payee(4, "Uber"),
      payee(5, "Old Shop"),
      payee(6, "Transfer"),
      payee(7, "Bakery")
    ]

    const transactions = [
      spent(1, "Loblaws", "2026-10-20"),
      spent(2, "Loblaws", "2026-10-30", { _tag: "Category", categoryId: groceries }, visa),
      spent(3, "Uber", "2026-10-25"),
      spent(4, "Bakery", "2026-10-25"),
      spent(5, "Old Shop", "2026-06-01"),
      spent(6, "Transfer", "2026-10-29", { _tag: "Transfer", accountId: visa })
    ]

    const tiles = tilesOf(payees, transactions, today, [])

    assert.deepStrictEqual(
      tiles.map((tile) => [tile.payee.name, tile.pinned, tile.uses]),
      [
        ["Rent", true, 0],
        ["Costco", true, 0],
        ["Loblaws", false, 2],
        ["Bakery", false, 1],
        ["Uber", false, 1]
      ]
    )
    assert.deepStrictEqual(
      Option.map(tiles[2]?.usual ?? Option.none(), (usual) => usual.accountId),
      Option.some(visa)
    )
    assert.deepStrictEqual(tiles[0]?.usual, Option.none())
    assert.deepStrictEqual(
      tilesOf(payees, transactions, today, ["Loblaws", "Rent"]).map((tile) => tile.payee.name),
      ["Costco", "Bakery", "Uber"]
    )
  })

  it("shows twelve tiles, or every pinned one when more are pinned", () => {
    const many = Array.from({ length: 20 }, (_, index) => payee(index, `Shop ${String(index)}`))
    const used = many.map((entry, index) => spent(index, entry.name, "2026-10-30"))
    const pinnedAll = many.map((entry, index) => ({ ...entry, pinned: index + 1 }))

    assert.strictEqual(tilesOf(many, used, today, []).length, tileLimit)
    assert.strictEqual(tilesOf(pinnedAll, [], today, []).length, 20)
  })

  it("pins after the last pin and finds any payee by part of its name", () => {
    const payees = [payee(1, "Loblaws", { pinned: 3 }), payee(2, "No Frills"), payee(3, "Costco Gas")]

    assert.strictEqual(nextPin(payees), 4)
    assert.strictEqual(nextPin([]), 1)
    assert.deepStrictEqual(
      searched(payees, "co").map((entry) => entry.name),
      ["Costco Gas"]
    )
    assert.deepStrictEqual(searched(payees, "  "), [])
  })
})

describe("a payee's usual transaction", () => {
  it("is the latest one, whatever order they come in", () => {
    const older = spent(1, "Loblaws", "2026-09-01")
    const newer = spent(2, "Loblaws", "2026-10-01")

    assert.deepStrictEqual(
      [latestOf([older, newer]), latestOf([newer, older]), latestOf([])],
      [Option.some(newer), Option.some(newer), Option.none()]
    )
  })
})

describe("finding a site's icon", () => {
  it("tries the page's touch icon, then its icons, then the usual paths, each once", () => {
    const html = `<html><head>
      <link rel="stylesheet" href="/a.css">
      <link rel='icon' href='/favicon-32.png' sizes='32x32'>
      <LINK REL="apple-touch-icon" HREF="https://cdn.loblaws.ca/touch.png">
      <link rel=icon href=/favicon.ico>
      <link rel="icon" href="">
      <link rel="mask-icon" href="/mask.svg">
    </head></html>`

    assert.deepStrictEqual(iconCandidates(Domain.make("loblaws.ca"), html), [
      "https://cdn.loblaws.ca/touch.png",
      "https://loblaws.ca/favicon-32.png",
      "https://loblaws.ca/favicon.ico",
      "https://loblaws.ca/apple-touch-icon.png"
    ])
    assert.deepStrictEqual(iconCandidates(Domain.make("x.ca"), "<link rel=icon href='http://[bad'>"), [
      "https://x.ca/apple-touch-icon.png",
      "https://x.ca/favicon.ico"
    ])
  })

  it("keeps an image as a data URL, and nothing that isn't an image or is too big", () => {
    const png = Uint8Array.from([137, 80, 78, 71])

    assert.deepStrictEqual(
      siteImageOf("image/png; charset=binary", png),
      Option.some(SiteImage.make("data:image/png;base64,iVBORw=="))
    )
    assert.deepStrictEqual(siteImageOf("text/html", png), Option.none())
    assert.deepStrictEqual(siteImageOf("image/png", new Uint8Array(200_000)), Option.none())
  })
})
