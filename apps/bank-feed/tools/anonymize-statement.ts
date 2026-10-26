const [source, target] = Bun.argv.slice(2)
if (source === undefined || target === undefined)
  throw new Error("usage: anonymize-statement <statement.csv> <fixture.csv>")

const fieldsOf = (line: string): ReadonlyArray<string> =>
  Array.from(line.matchAll(/(?:^|,)("(?:[^"]|"")*"|[^,]*)/g), (found) => String(found[1]))

const lines = (await Bun.file(source).text()).split("\n").filter((line) => line.trim() !== "")
const [header = "", ...rows] = lines
const parsed = rows.map(fieldsOf)
const kinds = parsed.map((fields) => String(fields[1]).replaceAll(`"`, ""))
const descriptions = Array.from(new Set(parsed.map((fields) => `${fields[1]}|${fields[2]}`)))
const placeholder = (fields: ReadonlyArray<string>, at: number) =>
  `"${kinds[at]} ${descriptions.indexOf(`${fields[1]}|${fields[2]}`) + 1}"`

const scrubbed = parsed.map((fields, at) =>
  fields.map((field, column) => (column === 2 ? placeholder(fields, at) : field)).join(",")
)

await Bun.write(target, `${[header, ...scrubbed].join("\n")}\n`)
