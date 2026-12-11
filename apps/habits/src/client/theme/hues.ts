import { Hue } from "@sth-life/habits-domain/catalogue/Hue.ts"

export type { Hue }

import { colors } from "@sth-life/framework/client/theme/tokens.stylex.ts"

export const hueVar = (hue: Hue): string => colors[hue]

export const hues: ReadonlyArray<readonly [Hue, string]> = [
  ["sage", "Sage"],
  ["clay", "Clay"],
  ["sky", "Sky"],
  ["plum", "Plum"],
  ["sand", "Sand"],
  ["rose", "Rose"]
]
