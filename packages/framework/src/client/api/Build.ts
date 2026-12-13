import * as BuildId from "../BuildId.ts"

export const loadedEntry = (): string | undefined =>
  document.querySelector('script[type="module"][src]')?.getAttribute("src") ?? undefined

const stampedCommit = (): string | undefined =>
  document.querySelector(`meta[name="${BuildId.commitMetaName}"]`)?.getAttribute("content") ?? undefined

export const current = (): BuildId.BuildId => BuildId.read({ stamped: stampedCommit(), entrySrc: loadedEntry() })
