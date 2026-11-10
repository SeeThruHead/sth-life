import { assert, describe, it } from "@effect/vitest"
import { UserId } from "@sth-life/kernel/Ids.ts"
import { NoSuperAdmin, SuperAdminExists, SuperAdminProtected, UserNotFound, isSuperAdmin } from "./SuperAdmin.ts"

describe("super admin", () => {
  it("is the one operator subject, and nothing else", () => {
    assert.isTrue(isSuperAdmin("operator|super-admin"))
    assert.isFalse(isSuperAdmin("password|operator"))
  })

  it("explains each refusal in words an operator can act on", () => {
    assert.deepStrictEqual(
      [
        new SuperAdminExists().message,
        new NoSuperAdmin().message,
        new SuperAdminProtected().message,
        new UserNotFound({ userId: UserId.make("01900000-0000-7000-8000-0000000000aa") }).message
      ],
      [
        "A super admin already exists; use --rotate to replace its token",
        "There is no super admin yet; run bootstrap without --rotate first",
        "The super admin can't be renamed or deleted; rotate its token instead",
        "No user 01900000-0000-7000-8000-0000000000aa"
      ]
    )
  })
})
