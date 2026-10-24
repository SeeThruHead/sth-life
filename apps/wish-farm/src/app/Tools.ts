import { Toolkit } from "effect/ai"
import { GetProfile, UpdatePreferences } from "../features/account/contract.ts"

export const Tools = Toolkit.make(GetProfile.tool, UpdatePreferences.tool)
