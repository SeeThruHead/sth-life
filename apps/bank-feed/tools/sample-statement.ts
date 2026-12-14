import { createHash } from "node:crypto"

const [target] = Bun.argv.slice(2)

if (target === undefined) throw new Error("usage: sample-statement <fixture.csv>")

const seeded = (key: string): number =>
  parseInt(createHash("sha256").update(`sample-statement:${key}`).digest("hex").slice(0, 8), 16) / 0xffffffff

const between = (key: string, low: number, high: number): number => low + Math.floor(seeded(key) * (high - low))

const kinds = [
  { kind: "SPEND", sign: -1, low: 300, high: 9000, weight: 30 },
  { kind: "AFT_OUT", sign: -1, low: 5000, high: 60000, weight: 3 },
  { kind: "E_TRFOUT", sign: -1, low: 2000, high: 40000, weight: 3 },
  { kind: "AFT_IN", sign: 1, low: 50000, high: 250000, weight: 2 },
  { kind: "CASHBACK", sign: 1, low: 10, high: 900, weight: 2 }
]

const totalWeight = kinds.reduce((sum, entry) => sum + entry.weight, 0)

const kindAt = (key: string) => {
  const roll = seeded(key) * totalWeight
  const cumulative = kinds.map((entry, at) => kinds.slice(0, at + 1).reduce((sum, each) => sum + each.weight, 0))

  return kinds[cumulative.findIndex((reached) => roll < reached)] ?? kinds[0]
}

const rowCount = 60

const drafts = Array.from({ length: rowCount }, (_, at) => {
  const entry = kindAt(`kind:${at}`)
  const day = 1 + Math.floor((at / rowCount) * 30)

  return {
    date: `2026-09-${String(day).padStart(2, "0")}`,
    kind: entry.kind,
    description: `${entry.kind} ${between(`description:${at}`, 1, 25)}`,
    cents: entry.sign * between(`amount:${at}`, entry.low, entry.high)
  }
})

const interest = { date: "2026-09-30", kind: "INT", description: "INT 1", cents: between("interest", 100, 1500) }
const rows = [...drafts, interest]
const opening = between("opening", 200000, 500000)

const balances = rows.reduce<ReadonlyArray<number>>(
  (chain, row) => [...chain, (chain.at(-1) ?? opening) + row.cents],
  []
)

const quoted = (value: string) => `"${value}"`
const dollars = (cents: number) => quoted((cents / 100).toFixed(2))

const header = ["date", "transaction", "description", "amount", "balance", "currency"].map(quoted).join(",")

const lines = rows.map((row, at) =>
  [
    quoted(row.date),
    quoted(row.kind),
    quoted(row.description),
    dollars(row.cents),
    dollars(balances[at] ?? 0),
    quoted("CAD")
  ].join(",")
)

await Bun.write(target, `${[header, ...lines].join("\n")}\n`)
