export type Entry = { readonly id: string; readonly title: string; readonly group: string; readonly keys: string }

type Scored = { readonly entry: Entry; readonly score: number; readonly index: number }

const wordStart = (text: string, at: number): boolean => at === 0 || /[\s:/-]/.test(text.charAt(at - 1))

type Walk = { readonly from: number; readonly score: number; readonly last: number } | null

const walk = (text: string, query: string): Walk =>
  query.split("").reduce<Walk>(
    (state, letter) => {
      if (state === null) return null
      const at = text.indexOf(letter, state.from)

      if (at === -1) return null
      const bonus = (wordStart(text, at) ? 6 : 0) + (at === state.last + 1 ? 10 : 0) + 1

      return { from: at + 1, score: state.score + bonus, last: at }
    },
    { from: 0, score: 0, last: -2 }
  )

export const scoreOf = (title: string, query: string): number | null => {
  const wanted = query.trim().toLowerCase()

  if (wanted === "") return 0
  const found = walk(title.toLowerCase(), wanted.replace(/\s+/g, ""))

  return found === null ? null : found.score - title.length / 100
}

export const ranked = (entries: ReadonlyArray<Entry>, query: string): ReadonlyArray<Entry> =>
  entries
    .flatMap((entry, index): ReadonlyArray<Scored> => {
      const score = scoreOf(entry.title, query)

      return score === null ? [] : [{ entry, score, index }]
    })
    .toSorted((first, second) => second.score - first.score || first.index - second.index)
    .map((scored) => scored.entry)
