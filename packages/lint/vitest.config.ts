import { packageSuite } from "@sth-life/testing/Suites.ts"

export default packageSuite({
  name: "lint",
  include: ["*.test.ts"],
  covered: ["duplicates.ts", "typeOnly.ts", "fanIn.ts", "layout.ts"]
})
