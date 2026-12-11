import { addDays, daysBetween, weekStart } from "@sth-life/kernel/Day.ts"
import type { Day } from "@sth-life/kernel/Day.ts"
import type { HabitId } from "../Ids.ts"
import type { Member, Rules, Spacing } from "./Rules.ts"

type Offsets = ReadonlyArray<number>

type Chain = { readonly last: Day | null; readonly weeks: ReadonlyMap<Day, ReadonlyArray<Day>> }

const weekLength = 7

const spreads = (count: number, gap: number, from: number): ReadonlyArray<Offsets> => {
  if (count === 0) return [[]]

  return Array.from({ length: Math.max(0, weekLength - from) }, (_, step) => from + step).flatMap((first) =>
    spreads(count - 1, gap, first + gap).map((rest) => [first, ...rest])
  )
}

const fits = (from: number, gap: number) => Math.floor((weekLength - 1 - from) / gap) + 1

const mix = (hash: number) => {
  const shifted = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b)
  const again = Math.imul(shifted ^ (shifted >>> 13), 0xc2b2ae35)

  return (again ^ (again >>> 16)) >>> 0
}

const seed = (text: string) =>
  mix(Array.from(text).reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 0x01000193), 0x811c9dc5))

const firstOpen = (rules: Member, start: Day, last: Day | null): number => {
  const sinceTracked = Math.max(0, daysBetween(start, rules.trackedSince))

  return last === null ? sinceTracked : Math.max(sinceTracked, daysBetween(start, addDays(last, rules.restDays + 1)))
}

const pickWeek = (rules: Member, start: Day, last: Day | null): ReadonlyArray<Day> => {
  const gap = rules.restDays + 1
  const from = firstOpen(rules, start, last)
  const options = spreads(Math.min(rules.perWeek, fits(from, gap)), gap, from)
  const pick = seed(`${rules.id}|${start}`) % options.length

  return options
    .filter((_, index) => index === pick)
    .flatMap((offsets) => offsets.map((offset) => addDays(start, offset)))
}

export type Deferrals = (id: HabitId) => ReadonlyArray<Day>

const none: Deferrals = () => []

type Moving = {
  readonly member: Member
  readonly start: Day
  readonly before: Day | null
  readonly blocked: ReadonlyArray<Day>
  readonly blockGap: number
  readonly deferred: ReadonlyArray<Day>
}

const choose = (days: ReadonlyArray<Day>, count: number): ReadonlyArray<ReadonlyArray<Day>> => {
  if (count === 0) return [[]]

  return days.flatMap((day, index) => choose(days.slice(index + 1), count - 1).map((rest) => [day, ...rest]))
}

const weekOf = (start: Day): ReadonlyArray<Day> =>
  Array.from({ length: weekLength }, (_, offset) => addDays(start, offset))

const clearOf = (moving: Moving, day: Day): boolean =>
  moving.blocked.every((other) => Math.abs(daysBetween(other, day)) >= moving.blockGap)

const isOpen = (moving: Moving, after: Day, day: Day): boolean => {
  if (day <= after) return false

  if (moving.deferred.includes(day)) return false

  return clearOf(moving, day)
}

const moveFrom =
  (moving: Moving) =>
  (days: ReadonlyArray<Day>, deferred: Day): ReadonlyArray<Day> => {
    if (!days.includes(deferred)) return days
    const kept = days.filter((day) => day < deferred)
    const owed = days.length - kept.length
    const last = latest(kept) ?? moving.before ?? undefined
    const open = weekOf(moving.start).filter((day) => isOpen(moving, deferred, day))

    const options = Array.from({ length: owed + 1 }, (_, fewer) => owed - fewer).reduce<
      ReadonlyArray<ReadonlyArray<Day>>
    >(
      (chosen, count) =>
        chosen.length > 0
          ? chosen
          : choose(open, count).filter((each) => spacedFrom(each, last, moving.member.restDays + 1)),
      []
    )

    const pick = seed(`${moving.member.id}|${moving.start}|${deferred}`) % options.length

    return [...kept, ...options.filter((_, index) => index === pick).flat()]
  }

const moved = (moving: Moving, days: ReadonlyArray<Day>): ReadonlyArray<Day> =>
  moving.deferred
    .filter((day) => weekStart(day) === moving.start)
    .toSorted()
    .reduce(moveFrom(moving), days)

const extend =
  (rules: Member, deferred: ReadonlyArray<Day>) =>
  (chain: Chain, start: Day): Chain => {
    const days = moved(
      { member: rules, start, before: chain.last, blocked: [], blockGap: 0, deferred },
      pickWeek(rules, start, chain.last)
    )

    return {
      last: days.reduce<Day | null>((_, day) => day, chain.last),
      weeks: new Map([...chain.weeks, [start, days]])
    }
  }

const startsBetween = (first: Day, through: Day): ReadonlyArray<Day> => {
  const count = Math.max(0, Math.floor(daysBetween(first, weekStart(through)) / weekLength) + 1)

  return Array.from({ length: count }, (_, index) => addDays(first, index * weekLength))
}

const alone = (rules: Member, through: Day, deferred: ReadonlyArray<Day>): ReadonlyMap<Day, ReadonlyArray<Day>> =>
  startsBetween(weekStart(rules.trackedSince), through).reduce(extend(rules, deferred), {
    last: null,
    weeks: new Map()
  }).weeks

type Planned = { readonly id: HabitId; readonly start: Day; readonly days: ReadonlyArray<Day> }

type Joint = {
  readonly lasts: ReadonlyMap<HabitId, Day>
  readonly last: Day | null
  readonly planned: ReadonlyArray<Planned>
}

type Option = { readonly offsets: Offsets; readonly labels: ReadonlyArray<number> }

const countsUpTo = (caps: ReadonlyArray<number>, total: number): ReadonlyArray<ReadonlyArray<number>> => {
  const [cap, ...rest] = caps

  if (cap === undefined) return total === 0 ? [[]] : []

  return Array.from({ length: Math.min(cap, total) + 1 }, (_, taken) => taken).flatMap((taken) =>
    countsUpTo(rest, total - taken).map((others) => [taken, ...others])
  )
}

const arrangements = (counts: ReadonlyArray<number>): ReadonlyArray<ReadonlyArray<number>> => {
  if (counts.every((count) => count === 0)) return [[]]

  return counts.flatMap((count, member) =>
    count === 0 ? [] : arrangements(counts.with(member, count - 1)).map((rest) => [member, ...rest])
  )
}

const daysOf = (start: Day, option: Option, member: number): ReadonlyArray<Day> =>
  option.offsets.filter((_, index) => option.labels[index] === member).map((offset) => addDays(start, offset))

const spacedFrom = (days: ReadonlyArray<Day>, last: Day | undefined, gap: number): boolean =>
  days.reduce(
    (state, day) => ({
      ok: state.ok && (state.previous === null || daysBetween(state.previous, day) >= gap),
      previous: day
    }),
    { ok: true, previous: last ?? null }
  ).ok

const fitsMember = (member: Member, days: ReadonlyArray<Day>, last: Day | undefined): boolean =>
  days.every((day) => day >= member.trackedSince) && spacedFrom(days, last, member.restDays + 1)

const optionsFor = (spacing: Spacing, start: Day, chain: Joint, total: number): ReadonlyArray<Option> => {
  const gap = spacing.restDays + 1
  const from = chain.last === null ? 0 : Math.max(0, daysBetween(start, addDays(chain.last, gap)))
  const caps = spacing.members.map((member) => member.perWeek)

  return countsUpTo(caps, total).flatMap((counts) =>
    spreads(total, gap, from).flatMap((offsets) =>
      arrangements(counts)
        .map((labels) => ({ offsets, labels }))
        .filter((option) =>
          spacing.members.every((member, index) =>
            fitsMember(member, daysOf(start, option, index), chain.lasts.get(member.id))
          )
        )
    )
  )
}

const pickJoint = (spacing: Spacing, start: Day, chain: Joint): ReadonlyArray<Option> => {
  const most = spacing.members.reduce((sum, member) => sum + member.perWeek, 0)

  const options = Array.from({ length: most + 1 }, (_, fewer) => most - fewer).reduce<ReadonlyArray<Option>>(
    (chosen, total) => (chosen.length > 0 ? chosen : optionsFor(spacing, start, chain, total)),
    []
  )

  const pick = seed(`${spacing.id}|${start}`) % options.length

  return options.filter((_, index) => index === pick)
}

const latest = (days: ReadonlyArray<Day>): Day | null =>
  days.reduce<Day | null>((late, day) => (late === null || day > late ? day : late), null)

type Group = { readonly spacing: Spacing; readonly chain: Joint; readonly start: Day; readonly deferrals: Deferrals }

const daysFor = (plans: ReadonlyArray<Planned>, id: HabitId): ReadonlyArray<Day> =>
  plans.flatMap((plan) => (plan.id === id ? plan.days : []))

const keepsRest = (group: Group, member: Member, days: ReadonlyArray<Day>): boolean =>
  spacedFrom(days.toSorted(), group.chain.lasts.get(member.id), member.restDays + 1)

const swapped = (plans: ReadonlyArray<Planned>, id: HabitId, from: Day, to: Day): ReadonlyArray<Planned> =>
  plans.map((plan) =>
    plan.id === id ? { ...plan, days: plan.days.map((day) => (day === from ? to : day)).toSorted() } : plan
  )

const added = (plans: ReadonlyArray<Planned>, id: HabitId, day: Day): ReadonlyArray<Planned> =>
  plans.map((plan) => (plan.id === id ? { ...plan, days: [...plan.days, day].toSorted() } : plan))

const movedAlone = (group: Group, plans: ReadonlyArray<Planned>, member: Member, deferred: Day) => {
  const others = plans.filter((plan) => plan.id !== member.id).flatMap((plan) => plan.days)

  const moving: Moving = {
    member: { ...member, restDays: Math.max(member.restDays, group.spacing.restDays) },
    start: group.start,
    before: group.chain.lasts.get(member.id) ?? null,
    blocked: group.chain.last === null ? others : [group.chain.last, ...others],
    blockGap: group.spacing.restDays + 1,
    deferred: group.deferrals(member.id)
  }

  return plans.map((plan) => (plan.id === member.id ? { ...plan, days: moveFrom(moving)(plan.days, deferred) } : plan))
}

const nextAfter = (plans: ReadonlyArray<Planned>, member: Member, day: Day): Day | undefined =>
  daysFor(plans, member.id).find((each) => each > day)

const handedOver = (
  group: Group,
  plans: ReadonlyArray<Planned>,
  from: Member,
  to: Member,
  day: Day
): ReadonlyArray<Planned> | undefined => {
  const later = nextAfter(plans, to, day)

  if (later === undefined) {
    const taken = added(plans, to.id, day)

    return keepsRest(group, to, daysFor(taken, to.id)) ? movedAlone(group, taken, from, day) : undefined
  }

  const traded = swapped(swapped(plans, from.id, day, later), to.id, later, day)

  if (!keepsRest(group, from, daysFor(traded, from.id))) return undefined

  return keepsRest(group, to, daysFor(traded, to.id)) ? traded : undefined
}

const soonest =
  (plans: ReadonlyArray<Planned>, day: Day) =>
  (first: Member, second: Member): number => {
    const one = nextAfter(plans, first, day) ?? "9999-12-31"
    const two = nextAfter(plans, second, day) ?? "9999-12-31"

    return one < two ? -1 : one > two ? 1 : 0
  }

type Handing = {
  readonly plans: ReadonlyArray<Planned>
  readonly holder: Member | undefined
  readonly held: ReadonlyArray<Member>
}

const handOn =
  (group: Group, day: Day, putOff: ReadonlyArray<Member>) =>
  (state: Handing): Handing => {
    const holder = state.holder

    if (holder === undefined) return state

    if (!putOff.includes(holder)) return { ...state, holder: undefined }

    const takers = group.spacing.members
      .filter((member) => !state.held.includes(member))
      .filter((member) => day >= member.trackedSince)
      .toSorted(soonest(state.plans, day))

    const handed = takers.flatMap((taker) => {
      const plans = handedOver(group, state.plans, holder, taker, day)

      return plans === undefined ? [] : [{ taker, plans }]
    })[0]

    if (handed === undefined) return { ...state, plans: movedAlone(group, state.plans, holder, day), holder: undefined }

    return { plans: handed.plans, holder: handed.taker, held: [...state.held, handed.taker] }
  }

const rotate =
  (group: Group) =>
  (plans: ReadonlyArray<Planned>, day: Day): ReadonlyArray<Planned> => {
    const putOff = group.spacing.members.filter((member) => group.deferrals(member.id).includes(day))
    const holder = group.spacing.members.find((member) => daysFor(plans, member.id).includes(day))
    const held = holder === undefined ? [] : [holder]

    return group.spacing.members.reduce(handOn(group, day, putOff), { plans, holder, held }).plans
  }

const deferredIn = (spacing: Spacing, deferrals: Deferrals, start: Day): ReadonlyArray<Day> => [
  ...new Set(spacing.members.flatMap((member) => deferrals(member.id).filter((day) => weekStart(day) === start)))
]

const extendJoint =
  (spacing: Spacing, deferrals: Deferrals) =>
  (chain: Joint, start: Day): Joint => {
    const picked = deferredIn(spacing, deferrals, start)
      .toSorted()
      .reduce(
        rotate({ spacing, chain, start, deferrals }),
        pickJoint(spacing, start, chain).flatMap((option) =>
          spacing.members.map((member, index) => ({ id: member.id, start, days: daysOf(start, option, index) }))
        )
      )

    const newest = picked.flatMap(({ id, days }) => days.slice(-1).map((day) => [id, day] as const))

    return {
      lasts: new Map([...chain.lasts, ...newest]),
      last: latest([...(chain.last === null ? [] : [chain.last]), ...newest.map(([, day]) => day)]),
      planned: [...chain.planned, ...picked]
    }
  }

const together = (
  spacing: Spacing,
  through: Day,
  deferrals: Deferrals
): ReadonlyMap<HabitId, ReadonlyMap<Day, ReadonlyArray<Day>>> => {
  const begins = weekStart(spacing.startsOn)

  const before = spacing.members.map((member) => {
    const own = [...alone(member, through, deferrals(member.id))].filter(([start]) => start < begins)

    return { member, own, last: latest(own.flatMap(([, days]) => days)) }
  })

  const opened: Joint = {
    lasts: new Map(before.flatMap(({ member, last }) => (last === null ? [] : [[member.id, last] as const]))),
    last: latest(before.flatMap(({ last }) => (last === null ? [] : [last]))),
    planned: before.flatMap(({ member, own }) => own.map(([start, days]) => ({ id: member.id, start, days })))
  }

  const { planned } = startsBetween(begins, through).reduce(extendJoint(spacing, deferrals), opened)

  return new Map(
    spacing.members.map((member) => [
      member.id,
      new Map(planned.filter((each) => each.id === member.id).map((each) => [each.start, each.days] as const))
    ])
  )
}

export const weeks = (rules: Rules, through: Day, deferrals: Deferrals = none): ReadonlyMap<Day, ReadonlyArray<Day>> =>
  (rules.spacing === undefined ? undefined : together(rules.spacing, through, deferrals).get(rules.id)) ??
  alone(rules, through, deferrals(rules.id))

export const assigned = (rules: Rules, start: Day, deferrals: Deferrals = none): ReadonlyArray<Day> =>
  weeks(rules, start, deferrals).get(start) ?? []

const adding =
  (deferrals: Deferrals, habitId: HabitId, day: Day): Deferrals =>
  (id) =>
    id === habitId ? [...deferrals(id), day] : deferrals(id)

export const canDefer = (rules: Rules, day: Day, deferrals: Deferrals): boolean => {
  if (rules.kind !== "do") return false
  const start = weekStart(day)
  const planned = assigned(rules, start, deferrals)

  if (!planned.includes(day)) return false

  return assigned(rules, start, adding(deferrals, rules.id, day)).length === planned.length
}
