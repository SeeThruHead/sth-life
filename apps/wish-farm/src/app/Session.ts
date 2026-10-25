import { SessionCookie } from "@sth-life/framework/Authentication.ts"

export const sessionCookie = "wish_farm_session"

export const layer = SessionCookie.named("wish-farm")
