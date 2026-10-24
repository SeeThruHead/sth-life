import type { Appearance } from "@sth-life/framework/client/theme/themes.ts"
import { defaultAppearance } from "@sth-life/framework/client/theme/themes.ts"

export type Globals = Partial<Appearance>

export const appearanceOf = (globals: Globals): Appearance => ({
  look: globals.look ?? defaultAppearance.look,
  palette: globals.palette ?? defaultAppearance.palette,
  mode: globals.mode ?? defaultAppearance.mode
})
