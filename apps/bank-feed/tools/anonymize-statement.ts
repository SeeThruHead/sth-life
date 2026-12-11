const [source, target] = Bun.argv.slice(2)

if (source === undefined || target === undefined)
  throw new Error("usage: anonymize-statement <statement.csv> <fixture.csv>")

const fieldsOf = (line: string): ReadonlyArray<string> =>
  Array.from(line.matchAll(/(?:^|,)("(?:[^"]|"")*"|[^,]*)/g), (found) => String(found[1]))

const unquoted = (field: string | undefined): string => String(field).replaceAll(`"`, "")

const randomCents = (low: number, high: number): number => {
  const [value = 0] = crypto.getRandomValues(new Uint32Array(1))

  return low + (value % (high - low))
}

const small = new Set(["INT", "CASHBACK"])

const lines = (await Bun.file(source).text()).split("\n").filter((line) => line.trim() !== "")
const [header = "", ...rows] = lines
const parsed = rows.map(fieldsOf)
const kinds = parsed.map((fields) => unquoted(fields[1]))
const descriptions = Array.from(new Set(parsed.map((fields) => `${fields[1]}|${fields[2]}`)))

const amounts = parsed.map((fields, at) => {
  const sign = Number(unquoted(fields[3])) < 0 ? -1 : 1

  return sign * (small.has(kinds[at] ?? "") ? randomCents(1, 1500) : randomCents(100, 60000))
})

const opening = randomCents(100000, 600000)

const balances = amounts.reduce<ReadonlyArray<number>>(
  (chain, amount) => [...chain, (chain.at(-1) ?? opening) + amount],
  []
)

const dollars = (cents: number) => `"${(cents / 100).toFixed(2)}"`

const faked = parsed.map((fields, at) =>
  [
    fields[0],
    fields[1],
    `"${kinds[at]} ${descriptions.indexOf(`${fields[1]}|${fields[2]}`) + 1}"`,
    dollars(amounts[at] ?? 0),
    dollars(balances[at] ?? 0),
    fields[5]
  ].join(",")
)

await Bun.write(target, `${[header, ...faked].join("\n")}\n`)
