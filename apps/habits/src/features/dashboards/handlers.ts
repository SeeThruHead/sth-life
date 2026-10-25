import { Effect } from "effect"
import * as Transport from "@sth-life/framework/Transport.ts"
import { DashboardsApi, DashboardsTools } from "./contract.ts"
import * as Handler from "@sth-life/framework/Handler.ts"
import { CreateBoard, DeleteBoard, ListBoards, SaveBoard } from "./contract.ts"
import * as Steps from "./steps.ts"

export const listBoards = Handler.make(ListBoards, Steps.listBoards)

export const createBoard = Handler.make(CreateBoard, Steps.createBoard)

export const saveBoard = Handler.make(SaveBoard, Steps.saveBoard)

export const deleteBoard = Handler.make(DeleteBoard, Steps.deleteBoard)

export const DashboardsHandlers = DashboardsApi.toLayer({
  ListBoards: listBoards.run,
  CreateBoard: createBoard.run,
  SaveBoard: saveBoard.run,
  DeleteBoard: deleteBoard.run
})

export const DashboardsToolHandlers = DashboardsTools.toLayer(
  Effect.all({
    ListBoards: Transport.tool(listBoards),
    CreateBoard: Transport.tool(createBoard),
    SaveBoard: Transport.tool(saveBoard),
    DeleteBoard: Transport.tool(deleteBoard)
  })
)
