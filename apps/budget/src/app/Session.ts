import { Layer } from "effect"
import { SessionCookie } from "@sth-life/framework/Authentication.ts"

export const sessionCookie = "budget_session"

export const layer = Layer.succeed(SessionCookie)(SessionCookie.of({ name: sessionCookie }))
