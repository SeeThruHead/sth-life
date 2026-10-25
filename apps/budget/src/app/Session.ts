import { SessionCookie } from "@sth-life/framework/Authentication.ts"

export const sessionCookie = "budget_session"

export const layer = SessionCookie.named("budget")
