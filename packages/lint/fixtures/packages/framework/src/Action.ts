import { Rpc, RpcGroup } from "effect/rpc"
import { Tool, Toolkit } from "effect/ai"
export const procedure = Rpc.make("Ping")
export const group = RpcGroup.make(procedure)
export const tool = Tool.make("Ping")
export const toolkit = Toolkit.make(tool)
