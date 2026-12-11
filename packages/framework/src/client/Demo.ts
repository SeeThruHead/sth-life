import { Effect, Struct } from "effect"
import type { Html } from "foldkit/html"

type Node = NonNullable<Html>

type Data = NonNullable<Node["data"]>

export const storageKey = "demo-mode"

export const maskedAmount = "$•••"

const maskedField = "•••"

const amounts = /(?:[-+−]\s?)?\$\s?\d[\d,]*(?:\.\d+)?(?:[kKmMbB](?![a-z]))?/g

const plainNumber = /^\s*[-+−]?\$?\s?\d[\d,]*(?:\.\d+)?\s*$/

const shownKeys = new Set(["title", "aria-label", "aria-valuetext", "placeholder", "alt"])

export const maskText = (text: string): string => text.replace(amounts, maskedAmount)

const maskRecord = <A extends Record<string, unknown>>(record: A): A => ({
  ...record,
  ...Object.fromEntries(
    Object.entries(record).flatMap(([key, value]) =>
      shownKeys.has(key) && typeof value === "string" ? [[key, maskText(value)]] : []
    )
  )
})

const maskData = (data: Data): Data => ({
  ...data,
  ...(data.attrs === undefined ? {} : { attrs: maskRecord(data.attrs) }),
  ...(data.props === undefined ? {} : { props: maskRecord(data.props) })
})

const isAmountField = (node: Node): boolean => {
  if (node.sel === undefined) return false

  if (!node.sel.startsWith("input")) return false
  const value: unknown = node.data?.props?.["value"]

  return typeof value === "string" && plainNumber.test(value)
}

const lockedField = (node: Node, data: Data): Node => ({
  ...node,
  elm: undefined,
  data: {
    ...Struct.omit(maskData(data), ["on", "hook"]),
    props: { ...data.props, value: maskedField, readOnly: true }
  }
})

const maskNode = (node: Node | string): Node | string => {
  if (typeof node === "string") return maskText(node)

  if (node.data !== undefined && isAmountField(node)) return lockedField(node, node.data)

  return {
    ...node,
    elm: undefined,
    text: node.text === undefined ? undefined : maskText(node.text),
    data: node.data === undefined ? undefined : maskData(node.data),
    children: node.children?.map(maskNode)
  }
}

export const maskAmounts = (html: Html): Html => {
  if (html === null) return null
  const masked = maskNode(html)

  return typeof masked === "string" ? html : masked
}

export const isOn = (storage: Pick<Storage, "getItem">): boolean => storage.getItem(storageKey) === "on"

export const remember = (on: boolean): Effect.Effect<void> =>
  Effect.sync(() =>
    on ? globalThis.localStorage.setItem(storageKey, "on") : globalThis.localStorage.removeItem(storageKey)
  ).pipe(Effect.ignore)
