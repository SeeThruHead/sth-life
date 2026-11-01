import { Option } from "effect"
import { PayeeId } from "../../kernel/Ids.ts"
import { Emoji, SiteImage, guessedSite } from "../../features/transactions/View.ts"
import type { QuickPayee, SiteIcon } from "../../features/transactions/View.ts"
import { Payee } from "../../domains/transactions/Transaction.ts"
import * as SampleAccounts from "./accounts.ts"

const names = [
  ...new Set(
    SampleAccounts.transactions
      .map((transaction) => transaction.payee)
      .filter((name) => !name.startsWith("Transfer") && name !== "Starting Balance")
  ),
  "Farmers Market",
  "Corner Bakery"
]

const pins: Readonly<Record<string, number>> = {
  Loblaws: 1,
  "Tim Hortons": 2,
  Costco: 3,
  Walmart: 4,
  "Corner Bakery": 5
}

const emojis: Readonly<Record<string, string>> = { "Landlord Properties": "🏠", "Farmers Market": "🥕" }

const idOf = (index: number) => PayeeId.make(`01900000-0000-7000-8000-f${String(index).padStart(11, "0")}`)

export const payees: ReadonlyArray<QuickPayee> = names.map((name, index) => {
  const emoji = emojis[name]

  return {
    id: idOf(index),
    name: Payee.make(name),
    pinned: pins[name] ?? null,
    icon: emoji === undefined ? null : { _tag: "Emoji", emoji: Emoji.make(emoji) }
  }
})

const badge = (letter: string, colour: string): SiteImage =>
  SiteImage.make(
    `data:image/svg+xml;base64,${btoa(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${colour}"/><text x="32" y="43" font-family="Helvetica,Arial,sans-serif" font-size="30" font-weight="700" fill="#fff" text-anchor="middle">${letter}</text></svg>`
    )}`
  )

const colours: Readonly<Record<string, readonly [string, string]>> = {
  Loblaws: ["L", "#d71920"],
  Costco: ["C", "#005daa"],
  Amazon: ["a", "#232f3e"],
  Walmart: ["W", "#0071ce"],
  Netflix: ["N", "#b20710"],
  "Tim Hortons": ["T", "#c8102e"],
  "Air Canada": ["A", "#d22630"]
}

export const siteIcons: ReadonlyArray<SiteIcon> = Object.entries(colours).flatMap(([name, [letter, colour]]) =>
  Option.toArray(Option.map(guessedSite(name), (domain) => ({ domain, image: badge(letter, colour) })))
)
