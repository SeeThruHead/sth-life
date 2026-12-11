import { Array, Option, Order, Schema, SchemaTransformation } from "effect"
import { addDays } from "@sth-life/kernel/Day.ts"
import type { Day } from "@sth-life/kernel/Day.ts"
import { AccountId, PayeeId } from "../../kernel/Ids.ts"
import { cleaned } from "./PayeeMatching.ts"
import { Payee } from "./Transaction.ts"
import type { Assignment, Transaction } from "./Transaction.ts"

export const Domain = Schema.String.check(
  Schema.isNonEmpty({ message: "Enter the payee's website" }),
  Schema.isMaxLength(120, { message: "Use 120 characters or fewer" }),
  Schema.isPattern(/^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/, {
    message: "Enter a website like loblaws.ca"
  })
).pipe(Schema.brand("Domain"))

export type Domain = typeof Domain.Type

export const DomainInput = Schema.Trim.pipe(
  Schema.decodeTo(
    Schema.String,
    SchemaTransformation.transform({
      decode: (text: string) =>
        text
          .toLowerCase()
          .replace(/^https?:\/\//, "")
          .replace(/^www\./, "")
          .replace(/[/?#].*$/, ""),
      encode: (text: string) => text
    })
  ),
  Schema.decodeTo(Domain)
)

export const Emoji = Schema.String.check(
  Schema.isNonEmpty({ message: "Pick an emoji" }),
  Schema.isMaxLength(16, { message: "Use one emoji" })
).pipe(Schema.brand("Emoji"))

export type Emoji = typeof Emoji.Type

export const EmojiInput = Schema.Trim.pipe(Schema.decodeTo(Emoji))

export const PayeeIcon = Schema.Union([
  Schema.TaggedStruct("Site", { domain: Domain }),
  Schema.TaggedStruct("Emoji", { emoji: Emoji })
])

export type PayeeIcon = typeof PayeeIcon.Type

export const SiteImage = Schema.String.check(
  Schema.isPattern(/^data:image\/(png|x-icon|vnd\.microsoft\.icon|svg\+xml|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/, {
    message: "An image as a data URL"
  }),
  Schema.isMaxLength(140_000, { message: "Icons are at most about 100 KB" })
).pipe(Schema.brand("SiteImage"))

export type SiteImage = typeof SiteImage.Type

export const QuickPayee = Schema.Struct({
  id: PayeeId,
  name: Payee,
  pinned: Schema.NullOr(Schema.Finite),
  icon: Schema.NullOr(PayeeIcon)
})

export type QuickPayee = typeof QuickPayee.Type

export const SiteIcon = Schema.Struct({ domain: Domain, image: SiteImage })

export type SiteIcon = typeof SiteIcon.Type

const knownSites: ReadonlyArray<readonly [string, string]> = [
  ["loblaws", "loblaws.ca"],
  ["no frills", "nofrills.ca"],
  ["real canadian superstore", "realcanadiansuperstore.ca"],
  ["superstore", "realcanadiansuperstore.ca"],
  ["zehrs", "zehrs.ca"],
  ["fortinos", "fortinos.ca"],
  ["metro", "metro.ca"],
  ["food basics", "foodbasics.ca"],
  ["sobeys", "sobeys.com"],
  ["freshco", "freshco.com"],
  ["farm boy", "farmboy.ca"],
  ["costco", "costco.ca"],
  ["walmart", "walmart.ca"],
  ["amazon", "amazon.ca"],
  ["shoppers drug mart", "shoppersdrugmart.ca"],
  ["shoppers", "shoppersdrugmart.ca"],
  ["rexall", "rexall.ca"],
  ["canadian tire", "canadiantire.ca"],
  ["home depot", "homedepot.ca"],
  ["the home depot", "homedepot.ca"],
  ["ikea", "ikea.com"],
  ["best buy", "bestbuy.ca"],
  ["indigo", "indigo.ca"],
  ["dollarama", "dollarama.com"],
  ["winners", "winners.ca"],
  ["tim hortons", "timhortons.ca"],
  ["starbucks", "starbucks.ca"],
  ["mcdonalds", "mcdonalds.com"],
  ["mcdonald s", "mcdonalds.com"],
  ["a w", "aw.ca"],
  ["subway", "subway.com"],
  ["uber eats", "ubereats.com"],
  ["uber", "uber.com"],
  ["lyft", "lyft.com"],
  ["doordash", "doordash.com"],
  ["skip the dishes", "skipthedishes.com"],
  ["skipthedishes", "skipthedishes.com"],
  ["netflix", "netflix.com"],
  ["spotify", "spotify.com"],
  ["apple", "apple.com"],
  ["google", "google.com"],
  ["youtube", "youtube.com"],
  ["disney plus", "disneyplus.com"],
  ["crave", "crave.ca"],
  ["rogers", "rogers.com"],
  ["bell", "bell.ca"],
  ["telus", "telus.com"],
  ["fido", "fido.ca"],
  ["koodo", "koodomobile.com"],
  ["virgin plus", "virginplus.ca"],
  ["freedom mobile", "freedommobile.ca"],
  ["enbridge", "enbridge.com"],
  ["enbridge gas", "enbridgegas.com"],
  ["alectra", "alectrautilities.com"],
  ["alectra utilities", "alectrautilities.com"],
  ["hydro one", "hydroone.com"],
  ["toronto hydro", "torontohydro.com"],
  ["shell", "shell.ca"],
  ["esso", "esso.ca"],
  ["petro canada", "petro-canada.ca"],
  ["ultramar", "ultramar.ca"],
  ["presto", "prestocard.ca"],
  ["go transit", "gotransit.com"],
  ["via rail", "viarail.ca"],
  ["air canada", "aircanada.com"],
  ["westjet", "westjet.com"],
  ["lcbo", "lcbo.com"],
  ["the beer store", "thebeerstore.ca"],
  ["beer store", "thebeerstore.ca"],
  ["wealthsimple", "wealthsimple.com"],
  ["questrade", "questrade.com"],
  ["paypal", "paypal.com"],
  ["etsy", "etsy.com"],
  ["ebay", "ebay.ca"],
  ["steam", "steampowered.com"],
  ["nintendo", "nintendo.com"],
  ["playstation", "playstation.com"],
  ["xbox", "xbox.com"],
  ["github", "github.com"],
  ["openai", "openai.com"],
  ["anthropic", "anthropic.com"],
  ["square one insurance", "squareone.ca"],
  ["city of hamilton", "hamilton.ca"]
]

const sites = new Map(knownSites)

export const guessedSite = (name: string): Option.Option<Domain> =>
  Option.map(Option.fromNullishOr(sites.get(cleaned(name))), (domain) => Domain.make(domain))

export const initials = (name: string): string => {
  const words = cleaned(name)
    .split(" ")
    .filter((word) => word !== "")

  const letters =
    words.length > 1
      ? words
          .slice(0, 2)
          .map((word) => word.slice(0, 1))
          .join("")
      : (words[0] ?? name).slice(0, 2)

  return letters.toUpperCase()
}

export const hueOf = (name: string): number =>
  Array.reduce(Array.fromIterable(name.toLowerCase()), 7, (hash, letter) => (hash * 31 + letter.charCodeAt(0)) % 360)

export type Look =
  | { readonly _tag: "Image"; readonly image: SiteImage }
  | { readonly _tag: "Emoji"; readonly emoji: Emoji }
  | { readonly _tag: "Initials"; readonly letters: string; readonly hue: number }

const siteOf = (payee: QuickPayee): Option.Option<Domain> =>
  payee.icon?._tag === "Site" ? Option.some(payee.icon.domain) : guessedSite(payee.name)

export const lookOf = (payee: QuickPayee, images: ReadonlyArray<SiteIcon>): Look => {
  if (payee.icon?._tag === "Emoji") return { _tag: "Emoji", emoji: payee.icon.emoji }
  const image = Option.flatMap(siteOf(payee), (domain) => Array.findFirst(images, (entry) => entry.domain === domain))

  if (Option.isSome(image)) return { _tag: "Image", image: image.value.image }

  return { _tag: "Initials", letters: initials(payee.name), hue: hueOf(payee.name) }
}

export type Usual = {
  readonly accountId: AccountId
  readonly assignment: Assignment
  readonly amount: number
}

export type Tile = {
  readonly payee: QuickPayee
  readonly pinned: boolean
  readonly uses: number
  readonly usual: Option.Option<Usual>
}

export const recentDays = 90

export const tileLimit = 12

const counted = (assignment: Assignment): boolean => assignment._tag !== "Transfer"

export const latestOf = (entries: ReadonlyArray<Transaction>): Option.Option<Transaction> =>
  Array.reduce(entries, Option.none<Transaction>(), (latest, entry) =>
    Option.isSome(latest) && latest.value.date > entry.date ? latest : Option.some(entry)
  )

const usualOf = (entries: ReadonlyArray<Transaction>): Option.Option<Usual> =>
  Option.map(latestOf(entries), (latest) => ({
    accountId: latest.accountId,
    assignment: latest.assignment,
    amount: latest.amount
  }))

const byUse = Order.combine(
  Order.flip(Order.mapInput(Order.Number, (tile: Tile) => tile.uses)),
  Order.mapInput(Order.String, (tile: Tile) => tile.payee.name.toLowerCase())
)

export const tilesOf = (
  payees: ReadonlyArray<QuickPayee>,
  transactions: ReadonlyArray<Transaction>,
  today: Day,
  hidden: ReadonlyArray<string>
): ReadonlyArray<Tile> => {
  const since = addDays(today, -recentDays)

  const tiles = payees
    .filter((payee) => !hidden.includes(payee.name))
    .map((payee) => {
      const entries = transactions.filter((entry) => entry.payee === payee.name && counted(entry.assignment))

      return {
        payee,
        pinned: payee.pinned !== null,
        uses: entries.filter((entry) => entry.date >= since).length,
        usual: usualOf(entries)
      }
    })

  const pinned = tiles
    .flatMap((tile) => (tile.payee.pinned === null ? [] : [{ tile, pin: tile.payee.pinned }]))
    .toSorted((first, second) => first.pin - second.pin)
    .map((entry) => entry.tile)

  const used = Array.sort(
    tiles.filter((tile) => !tile.pinned && tile.uses > 0),
    byUse
  )

  return [...pinned, ...used].slice(0, Math.max(tileLimit, pinned.length))
}

export const nextPin = (payees: ReadonlyArray<QuickPayee>): number =>
  payees.reduce((highest, payee) => Math.max(highest, payee.pinned ?? 0), 0) + 1

export const searched = (payees: ReadonlyArray<QuickPayee>, query: string): ReadonlyArray<QuickPayee> => {
  const wanted = cleaned(query)

  if (wanted === "") return []

  return payees.filter((payee) => cleaned(payee.name).includes(wanted)).slice(0, 8)
}

const linkTags = (html: string): ReadonlyArray<string> => [...html.matchAll(/<link\b[^>]*>/gi)].map((found) => found[0])

const attribute = (tag: string, name: string): string =>
  [...tag.matchAll(new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, "gi"))]
    .slice(0, 1)
    .flatMap((found) => found.slice(2).filter((value) => value !== undefined))
    .join("")

const rank = (rel: string): number => {
  if (rel.includes("apple-touch-icon")) return 0

  if (rel.split(/\s+/).includes("icon")) return 1

  return -1
}

const absolute = (domain: Domain, href: string): Option.Option<string> =>
  Option.liftThrowable(() => new URL(href, `https://${domain}/`).href)()

export const iconCandidates = (domain: Domain, html: string): ReadonlyArray<string> => {
  const linked = linkTags(html)
    .map((tag) => ({ rank: rank(attribute(tag, "rel").toLowerCase()), href: attribute(tag, "href") }))
    .filter((link) => link.rank >= 0 && link.href !== "")
    .toSorted((first, second) => first.rank - second.rank)
    .flatMap((link) => Option.toArray(absolute(domain, link.href)))

  return [...new Set([...linked, `https://${domain}/apple-touch-icon.png`, `https://${domain}/favicon.ico`])]
}

const toBase64 = Schema.encodeSync(Schema.Uint8ArrayFromBase64)

export const siteImageOf = (contentType: string, bytes: Uint8Array): Option.Option<SiteImage> => {
  const type = contentType.replace(/;.*$/s, "").trim().toLowerCase()

  if (!type.startsWith("image/")) return Option.none()

  return Schema.decodeOption(SiteImage)(`data:${type};base64,${toBase64(bytes)}`)
}
