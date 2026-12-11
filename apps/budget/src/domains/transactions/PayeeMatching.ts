import { Array, Option, Schema } from "effect"
import { PayeeId } from "../../kernel/Ids.ts"
import type { Payee } from "./Transaction.ts"

export type PayeeUse = { readonly id: PayeeId; readonly name: Payee; readonly uses: number }

export const Confidence = Schema.Literals(["certain", "likely"])

export type Confidence = typeof Confidence.Type

export type Suggestion = {
  readonly keep: PayeeId
  readonly merge: ReadonlyArray<PayeeId>
  readonly confidence: Confidence
}

export const cleaned = (name: string): string =>
  name
    .toLowerCase()
    .replaceAll(/[#*]\s*\w*\d\w*/g, " ")
    .replaceAll(/\d{3,}/g, " ")
    .replaceAll(/\.(com|ca|net|org)\b/g, " ")
    .replaceAll(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word !== "")
    .join(" ")

const words = (name: string): ReadonlyArray<string> =>
  cleaned(name)
    .split(" ")
    .filter((word) => word !== "")

const startsWithAll = (longer: ReadonlyArray<string>, shorter: ReadonlyArray<string>): boolean =>
  shorter.length > 0 && shorter.every((word, index) => longer[index] === word)

export const closeNames = (left: string, right: string): boolean => {
  const a = words(left)
  const b = words(right)

  if (a.join(" ") === b.join(" ")) return false
  const [longer, shorter] = a.length >= b.length ? [a, b] : [b, a]

  return shorter.join("").length >= 4 && startsWithAll(longer, shorter)
}

const byUse = (left: PayeeUse, right: PayeeUse): number =>
  right.uses - left.uses || left.name.length - right.name.length || left.id.localeCompare(right.id)

const suggestionOf = (group: ReadonlyArray<PayeeUse>, confidence: Confidence): ReadonlyArray<Suggestion> => {
  const sorted = group.toSorted(byUse)

  if (sorted.length < 2) return []

  return sorted
    .slice(0, 1)
    .map((keep) => ({ keep: keep.id, merge: sorted.slice(1).map((payee) => payee.id), confidence }))
}

const certainGroups = (payees: ReadonlyArray<PayeeUse>): ReadonlyArray<ReadonlyArray<PayeeUse>> => {
  const keys = [...new Set(payees.map((payee) => cleaned(payee.name)))].filter((key) => key !== "")

  return keys.map((key) => payees.filter((payee) => cleaned(payee.name) === key))
}

type Grouping = { readonly groups: ReadonlyArray<ReadonlyArray<PayeeUse>>; readonly used: ReadonlySet<PayeeId> }

const nearby = (payee: PayeeUse, candidates: ReadonlyArray<PayeeUse>, used: ReadonlySet<PayeeId>) =>
  candidates.filter((other) => other.id !== payee.id && !used.has(other.id) && closeNames(payee.name, other.name))

const likelyGroups = (payees: ReadonlyArray<PayeeUse>): ReadonlyArray<ReadonlyArray<PayeeUse>> =>
  payees.toSorted(byUse).reduce<Grouping>(
    (state, payee) => {
      if (state.used.has(payee.id)) return state
      const others = nearby(payee, payees, state.used)

      if (others.length === 0) return state

      return {
        groups: [...state.groups, [payee, ...others]],
        used: new Set([...state.used, payee.id, ...others.map((other) => other.id)])
      }
    },
    { groups: [], used: new Set() }
  ).groups

export const suggestions = (payees: ReadonlyArray<PayeeUse>): ReadonlyArray<Suggestion> => {
  const certain = certainGroups(payees).flatMap((group) => suggestionOf(group, "certain"))
  const taken = new Set(certain.flatMap((suggestion) => suggestion.merge))

  return [
    ...certain,
    ...likelyGroups(payees.filter((payee) => !taken.has(payee.id))).flatMap((group) => suggestionOf(group, "likely"))
  ]
}

export const Answer = Schema.Struct({
  groups: Schema.Array(Schema.Struct({ keep: PayeeId, merge: Schema.Array(PayeeId) }))
})

export type Answer = typeof Answer.Type

export const promptFor = (likely: ReadonlyArray<Suggestion>, names: ReadonlyArray<PayeeUse>): string => {
  const nameOf = (id: PayeeId) => names.find((payee) => payee.id === id)?.name ?? id

  const lines = likely.map(
    (suggestion) =>
      `- keep ${suggestion.keep} "${nameOf(suggestion.keep)}"; maybe the same: ${suggestion.merge
        .map((id) => `${id} "${nameOf(id)}"`)
        .join(", ")}`
  )

  return [
    "These payees from a personal budget might be the same business written differently.",
    "For each line, decide which of the 'maybe the same' payees really are the same business as the one to keep.",
    'Answer only with JSON shaped as {"groups":[{"keep":"<id>","merge":["<id>"]}]}, leaving out any you are unsure of.',
    ...lines
  ].join("\n")
}

export const confirmed = (answer: Answer, likely: ReadonlyArray<Suggestion>): ReadonlyArray<Suggestion> =>
  answer.groups.flatMap((group) => {
    const asked = likely.find((suggestion) => suggestion.keep === group.keep)

    if (asked === undefined) return []
    const merge = group.merge.filter((id) => asked.merge.includes(id))

    return merge.length === 0 ? [] : [{ keep: group.keep, merge, confidence: "certain" as const }]
  })

export const searched = <P extends { readonly name: string }>(
  payees: ReadonlyArray<P>,
  search: string
): ReadonlyArray<P> => {
  const wanted = search.trim().toLowerCase()

  return payees.filter((payee) => payee.name.toLowerCase().includes(wanted))
}

export const existingPayee = <P extends { readonly id: string; readonly name: string }>(
  payees: ReadonlyArray<P>,
  name: string,
  except: string | null
): Option.Option<P> => Array.findFirst(payees, (payee) => payee.id !== except && cleaned(payee.name) === cleaned(name))
