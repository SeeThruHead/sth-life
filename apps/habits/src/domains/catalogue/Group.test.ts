import { assert, describe, it } from "@effect/vitest"
import { Schema } from "effect"
import { Day } from "@sth-life/kernel/Day.ts"
import { GroupId, HabitId } from "../../kernel/Ids.ts"
import * as Form from "@sth-life/framework/Form.ts"
import { GroupFields, GroupMembersInput, GroupNameInput, GroupNotFound, HabitInAnotherGroup, clashes } from "./Group.ts"
import type { Group } from "./Group.ts"
import { RestDays } from "./Habit.ts"
import { GroupName } from "./Group.ts"

const gym = HabitId.make("01900000-0000-7000-8000-0000000000a1")
const spinbike = HabitId.make("01900000-0000-7000-8000-0000000000a2")
const yoga = HabitId.make("01900000-0000-7000-8000-0000000000a3")
const workouts: Group = {
  id: GroupId.make("01900000-0000-7000-8000-0000000000f1"),
  name: GroupName.make("Workouts"),
  habitIds: [gym, spinbike],
  restDays: RestDays.make(1),
  startsOn: Day.make("2026-10-24")
}

const problem = (input: unknown) =>
  Schema.decodeUnknownResult(GroupFields)(input).pipe((result) =>
    result._tag === "Failure" ? result.failure.message : "ok"
  )

describe("groups", () => {
  it("needs at least two habits, each named once", () => {
    assert.strictEqual(problem({ name: "Workouts", habitIds: [gym, spinbike], restDays: 1 }), "ok")
    assert.include(problem({ name: "Workouts", habitIds: [gym], restDays: 1 }), "Choose at least two habits")
    assert.include(problem({ name: "Workouts", habitIds: [gym, gym], restDays: 1 }), "Choose each habit once")
  })

  it("reads what a person typed and picked into a name and members, in their words", () => {
    assert.deepStrictEqual(Form.messages(GroupNameInput, "  Workouts "), [])
    assert.deepStrictEqual(Form.messages(GroupNameInput, " "), ["Enter a name"])
    assert.deepStrictEqual(Form.messages(GroupMembersInput, `${gym},${spinbike}`), [])
    assert.deepStrictEqual(Form.messages(GroupMembersInput, ""), ["Choose at least two habits"])
    assert.deepStrictEqual(Form.messages(GroupMembersInput, gym), ["Choose at least two habits"])
    assert.deepStrictEqual(Form.messages(GroupMembersInput, `${gym},${gym}`), ["Choose each habit once"])
    assert.deepStrictEqual(Schema.decodeSync(GroupMembersInput)(`${gym},${spinbike}`), [gym, spinbike])
    assert.strictEqual(Schema.encodeSync(GroupMembersInput)([gym, spinbike]), `${gym},${spinbike}`)
  })

  it("finds habits that are already in a different group", () => {
    assert.deepStrictEqual(clashes([workouts], { id: workouts.id, habitIds: [gym, yoga] }), [])
    assert.deepStrictEqual(
      clashes([workouts], { id: GroupId.make("01900000-0000-7000-8000-0000000000f2"), habitIds: [yoga, spinbike] }),
      [{ habitId: spinbike, groupId: workouts.id }]
    )
  })

  it("says what went wrong in words", () => {
    assert.strictEqual(new GroupNotFound({ groupId: workouts.id }).message, "That group doesn't exist or was removed")
    assert.strictEqual(
      new HabitInAnotherGroup({ habitId: gym, groupId: workouts.id }).message,
      "That habit is already in another group; take it out of that group first"
    )
  })
})
