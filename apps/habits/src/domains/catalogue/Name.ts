import { Schema } from "effect"

export const Name = Schema.String.check(
  Schema.isTrimmed({ message: "Remove the spaces at the start and end" }),
  Schema.isNonEmpty({ message: "Enter a name" }),
  Schema.isMaxLength(80, { message: "Use 80 characters or fewer" })
)
