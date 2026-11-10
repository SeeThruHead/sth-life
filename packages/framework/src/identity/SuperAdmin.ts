import { Schema } from "effect"
import { UserId } from "@sth-life/kernel/Ids.ts"
import { DisplayName, Subject, Username } from "./Account.ts"
import { ApiTokenName } from "./ApiToken.ts"

export const superAdminSubject = Subject.make("operator|super-admin")

export const superAdminName = DisplayName.make("Super admin")

export const superAdminTokenName = ApiTokenName.make("super-admin")

export const isSuperAdmin = (subject: string): boolean => subject === superAdminSubject

export const UserView = Schema.Struct({
  id: UserId,
  displayName: DisplayName,
  username: Schema.NullOr(Username),
  superAdmin: Schema.Boolean
})

export type UserView = typeof UserView.Type

export class SuperAdminExists extends Schema.TaggedError<SuperAdminExists, { readonly brand: unique symbol }>()(
  "SuperAdminExists",
  {}
) {
  override get message() {
    return "A super admin already exists; use --rotate to replace its token"
  }
}

export class NoSuperAdmin extends Schema.TaggedError<NoSuperAdmin, { readonly brand: unique symbol }>()(
  "NoSuperAdmin",
  {}
) {
  override get message() {
    return "There is no super admin yet; run bootstrap without --rotate first"
  }
}

export class UserNotFound extends Schema.TaggedError<UserNotFound, { readonly brand: unique symbol }>()(
  "UserNotFound",
  { userId: UserId }
) {
  override get message() {
    return `No user ${this.userId}`
  }
}

export class SuperAdminProtected extends Schema.TaggedError<SuperAdminProtected, { readonly brand: unique symbol }>()(
  "SuperAdminProtected",
  {}
) {
  override get message() {
    return "The super admin can't be renamed or deleted; rotate its token instead"
  }
}
