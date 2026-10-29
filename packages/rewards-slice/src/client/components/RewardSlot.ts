import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { Button } from "@sth-life/framework/client/components/controls/Button.ts"
import { Sheet } from "@sth-life/framework/client/components/layout/Sheet.ts"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors } from "@sth-life/framework/client/theme/tokens.stylex.ts"
import type { Day } from "@sth-life/kernel/Day.ts"
import type { RewardView } from "../../Api.ts"
import { Message, rewardFor, summary, weekLabel, weekText } from "../Slot.ts"
import type { Model } from "../Slot.ts"

const styles = stylex.create({
  body: { display: "flex", flexDirection: "column", gap: "12px", fontSize: "14px", color: colors.ink },
  title: { margin: 0, fontSize: "16px", fontWeight: 750 },
  text: { margin: 0 },
  quiet: { margin: 0, color: colors.inkSoft },
  error: { margin: 0, color: colors.clay, fontWeight: 650 },
  weeks: { margin: 0, paddingInlineStart: "18px", display: "flex", flexDirection: "column", gap: "4px" },
  actions: { display: "flex", gap: "8px", flexWrap: "wrap" }
})

export type Habit = { readonly id: string; readonly name: string }

const weeks = <M>(h: HtmlBuilder<M>, reward: RewardView): Html =>
  reward.weeks.length === 0
    ? h.p(sx(h, styles.quiet), ["The first week starts soon."])
    : h.ul(
        [...sx(h, styles.weeks), h.AriaLabel(`Weeks of ${reward.habitName}`)],
        reward.weeks.map((week) => h.li([], [`${weekLabel(week.week)}: ${weekText(week, reward.amount)}`]))
      )

const rewardBlock = (h: HtmlBuilder<Message>, reward: RewardView, busy: boolean): ReadonlyArray<Html> => [
  h.p(sx(h, styles.text), [summary(reward)]),
  weeks(h, reward),
  ...(busy
    ? []
    : [
        Button(h, {
          label: `Stop the reward on ${reward.habitName}`,
          onPress: Message.PressedStop({ rewardId: reward.id }),
          tone: "danger"
        })
      ])
]

const status = (h: HtmlBuilder<Message>, model: Model): ReadonlyArray<Html> => [
  ...(model.overview === null ? [h.p(sx(h, styles.quiet), ["Loading rewards…"])] : []),
  ...(model.error === null ? [] : [h.p([...sx(h, styles.error), h.Role("alert")], [model.error])])
]

const closing = (h: HtmlBuilder<Message>): Html =>
  h.div(sx(h, styles.actions), [Button(h, { label: "Close", onPress: Message.Closed(), tone: "quiet" })])

const habitBody = (h: HtmlBuilder<Message>, model: Model, habit: Habit, today: Day): ReadonlyArray<Html> => {
  if (model.overview === null) return []
  if (model.overview.unavailable !== null) return [h.p(sx(h, styles.text), [model.overview.unavailable])]
  const reward = rewardFor(model, habit.id)
  if (reward !== undefined) return rewardBlock(h, reward, model.busy)

  return [
    h.p(sx(h, styles.text), [
      `Put $250 on a perfect week of ${habit.name}. Each week $250 is set aside in YNAB. A perfect week sends it to the treat Wish Farm is funding now; any other week sends it to the saving.`
    ]),
    ...(model.busy
      ? []
      : [
          Button(h, {
            label: "Start the reward",
            onPress: Message.PressedStart({ habitId: habit.id, habitName: habit.name, today })
          })
        ])
  ]
}

const listBody = (h: HtmlBuilder<Message>, model: Model): ReadonlyArray<Html> => {
  if (model.overview === null) return []
  if (model.overview.unavailable !== null) return [h.p(sx(h, styles.text), [model.overview.unavailable])]
  if (model.overview.rewards.length === 0)
    return [h.p(sx(h, styles.quiet), ["No habit rewards yet. Start one from a habit in Habits."])]

  return model.overview.rewards.flatMap((reward) => [
    h.h3(sx(h, styles.title), [reward.habitName]),
    ...rewardBlock(h, reward, model.busy)
  ])
}

const dialog = (h: HtmlBuilder<Message>, label: string, body: ReadonlyArray<Html>, model: Model): Html =>
  Sheet(h, {
    label,
    children: [
      h.div(sx(h, styles.body), [h.h2(sx(h, styles.title), [label]), ...status(h, model), ...body, closing(h)])
    ]
  })

export const habitActions = (model: Model, habit: Habit, today: Day, h: HtmlBuilder<Message>): Html =>
  model.open?.habitId === habit.id
    ? dialog(h, `Reward for ${habit.name}`, habitBody(h, model, habit, today), model)
    : Button(h, {
        label: "Reward",
        onPress: Message.Opened({ opening: { habitId: habit.id, habitName: habit.name } }),
        tone: "quiet"
      })

export const wishActions = (model: Model, h: HtmlBuilder<Message>): Html =>
  model.open !== null && model.open.habitId === null
    ? dialog(h, "Habit rewards", listBody(h, model), model)
    : Button(h, {
        label: "Habit rewards",
        onPress: Message.Opened({ opening: { habitId: null, habitName: "" } }),
        tone: "quiet"
      })
