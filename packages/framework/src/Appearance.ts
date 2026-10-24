import { Schema } from "effect"

export const Look = Schema.Literals(["soft", "crisp", "calm"])

export type Look = typeof Look.Type

export const Palette = Schema.Literals(["linen", "ember", "tide", "moss", "dusk", "graphite", "bloom", "ynab"])

export type Palette = typeof Palette.Type

export const Mode = Schema.Literals(["light", "dark"])

export type Mode = typeof Mode.Type

export const Appearance = Schema.Struct({ look: Look, palette: Palette, mode: Mode })

export type Appearance = typeof Appearance.Type

export const defaultAppearance: Appearance = { look: "soft", palette: "linen", mode: "light" }
