import * as BuildId from "../BuildId.ts"

export const loadedEntry = (): string | undefined =>
  document.querySelector('script[type="module"][src]')?.getAttribute("src") ?? undefined

export const current = (): BuildId.BuildId =>
  BuildId.read({ stamped: import.meta.env["STH_LIFE_COMMIT"], entrySrc: loadedEntry() })
