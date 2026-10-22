import { Layer } from "effect"
import { SessionCookie } from "@sth-life/framework/Authentication.ts"

export const sessionCookie = "habits_session"

export const layer = Layer.succeed(SessionCookie)(SessionCookie.of({ name: sessionCookie }))
