import { assert, describe, it } from "@effect/vitest"
import type { Html } from "foldkit/html"
import { isOn, maskAmounts, maskText, maskedAmount, storageKey } from "./Demo.ts"

type Node = NonNullable<Html>

const el = (sel: string, data: Node["data"], children: ReadonlyArray<Node | string> = []): Node => ({
  sel,
  data,
  children: [...children],
  elm: undefined,
  text: undefined,
  key: undefined
})

const textNode = (text: string): Node => ({
  sel: undefined,
  data: undefined,
  children: undefined,
  elm: undefined,
  text,
  key: undefined
})

const texts = (html: Html): ReadonlyArray<string> => {
  if (html === null) return []
  const own = html.text === undefined ? [] : [html.text]

  return [...own, ...(html.children ?? []).flatMap((child) => (typeof child === "string" ? [child] : texts(child)))]
}

const childAt = (html: Html, index: number): Node | undefined => {
  const child = html?.children?.[index]

  return typeof child === "string" ? undefined : child
}

describe("Demo mode", () => {
  it("masks every amount in a sentence, sign and all, and leaves the words", () => {
    assert.strictEqual(maskText("Rent $1,850.00 due"), `Rent ${maskedAmount} due`)
    assert.strictEqual(maskText("-$12.50 and +$3"), `${maskedAmount} and ${maskedAmount}`)
    assert.strictEqual(maskText("−$400 before the next payday"), `${maskedAmount} before the next payday`)
    assert.strictEqual(maskText("$ 12 and $2.5k saved"), `${maskedAmount} and ${maskedAmount} saved`)
    assert.strictEqual(maskText("3 of 8 cups, 45%, 2026-10-27"), "3 of 8 cups, 45%, 2026-10-27")
  })

  it("masks text, tooltips and labels all the way down the page, and keeps everything else", () => {
    const page = el("div", { class: { page: true }, props: { title: "Balance $900" } }, [
      el("span", { attrs: { "aria-label": "Groceries, $120 left" } }, ["Groceries"]),
      el("ul", {}, [el("li", {}, [textNode("$1,000")]), el("li", {}, ["Spent ", el("b", {}, ["$45.10"]), " of $50"])]),
      el("input", { props: { placeholder: "$0.00" } }),
      el("p", undefined, [])
    ])

    const masked = maskAmounts(page)

    assert.notMatch(texts(masked).join(" "), /\d/)
    assert.include(texts(masked).join(" "), "Groceries")
    assert.strictEqual(masked?.data?.props?.["title"], `Balance ${maskedAmount}`)
    assert.deepStrictEqual(masked?.data?.class, { page: true })
    assert.strictEqual(childAt(masked, 0)?.data?.attrs?.["aria-label"], `Groceries, ${maskedAmount} left`)
    assert.strictEqual(childAt(masked, 2)?.data?.props?.["placeholder"], maskedAmount)
    assert.isUndefined(childAt(masked, 3)?.data)
  })

  it("an amount field shows dots and can't be edited, while other fields are left alone", () => {
    const amount = maskAmounts(
      el("input", { props: { value: "1,250.00" }, on: { input: () => undefined }, hook: { insert: () => undefined } })
    )

    const name = maskAmounts(el("input", { props: { value: "Rent" } }))
    const empty = maskAmounts(el("input", { props: { value: "" } }))
    const bare = maskAmounts(el("input", undefined))

    assert.strictEqual(amount?.data?.props?.["value"], "•••")
    assert.isTrue(amount?.data?.props?.["readOnly"])
    assert.isUndefined(amount?.data?.on)
    assert.isUndefined(amount?.data?.hook)
    assert.strictEqual(name?.data?.props?.["value"], "Rent")
    assert.strictEqual(empty?.data?.props?.["value"], "")
    assert.isUndefined(bare?.data)
    assert.isNull(maskAmounts(null))
  })

  it("is on only when this browser remembers it on", () => {
    assert.isTrue(isOn({ getItem: (key) => (key === storageKey ? "on" : null) }))
    assert.isFalse(isOn({ getItem: () => null }))
    assert.isFalse(isOn({ getItem: () => "off" }))
  })
})
