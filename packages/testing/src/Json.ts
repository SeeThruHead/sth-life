import { Schema } from "effect"

const UnknownJson = Schema.fromJsonString(Schema.Unknown)

export const toJson = Schema.encodeSync(UnknownJson)

export const fromJson = Schema.decodeSync(UnknownJson)
