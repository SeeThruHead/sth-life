import { SessionCookie } from "@sth-life/framework/Authentication.ts"

export const sessionCookie = "habits_session"

export const layer = SessionCookie.named("habits")
