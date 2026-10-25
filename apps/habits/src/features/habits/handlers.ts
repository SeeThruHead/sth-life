import { Effect } from "effect"
import * as Transport from "@sth-life/framework/Transport.ts"
import { HabitsApi, HabitsTools } from "./contract.ts"
import * as Handler from "@sth-life/framework/Handler.ts"
import {
  ArchiveHabit,
  CreateCategory,
  CreateHabit,
  ListHabits,
  RemoveGroup,
  SaveGroup,
  UpdateCategory,
  UpdateHabit
} from "./contract.ts"
import * as Steps from "./steps.ts"

export const createCategory = Handler.make(CreateCategory, Steps.createCategory)

export const updateCategory = Handler.make(UpdateCategory, Steps.updateCategory)

export const createHabit = Handler.make(CreateHabit, Steps.createHabit)

export const updateHabit = Handler.make(UpdateHabit, Steps.updateHabit)

export const archiveHabit = Handler.make(ArchiveHabit, Steps.archiveHabit)

export const listHabits = Handler.make(ListHabits, Steps.listHabits)

export const saveGroup = Handler.make(SaveGroup, Steps.saveGroup)

export const removeGroup = Handler.make(RemoveGroup, Steps.removeGroup)

export const HabitsHandlers = HabitsApi.toLayer({
  CreateCategory: createCategory.run,
  UpdateCategory: updateCategory.run,
  CreateHabit: createHabit.run,
  UpdateHabit: updateHabit.run,
  ArchiveHabit: archiveHabit.run,
  ListHabits: listHabits.run,
  SaveGroup: saveGroup.run,
  RemoveGroup: removeGroup.run
})

export const HabitsToolHandlers = HabitsTools.toLayer(
  Effect.all({
    CreateCategory: Transport.tool(createCategory),
    UpdateCategory: Transport.tool(updateCategory),
    CreateHabit: Transport.tool(createHabit),
    UpdateHabit: Transport.tool(updateHabit),
    ArchiveHabit: Transport.tool(archiveHabit),
    ListHabits: Transport.tool(listHabits),
    SaveGroup: Transport.tool(saveGroup),
    RemoveGroup: Transport.tool(removeGroup)
  })
)
