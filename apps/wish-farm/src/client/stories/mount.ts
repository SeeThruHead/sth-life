import * as stylex from "@stylexjs/stylex"
import type { Schema } from "effect"
import { Runtime } from "foldkit"
import type { Update } from "foldkit"
import type { Html, HtmlBuilder } from "foldkit/html"
import { Themed } from "@sth-life/framework/client/components/layout/Themed.ts"
import type { Appearance } from "@sth-life/framework/client/theme/themes.ts"
import { chromes, inBrowser } from "./chrome.ts"
import type { Chrome } from "./chrome.ts"

export type Program<Model, Message> = {
  readonly Model: Schema.Codec<Model, unknown>
  readonly model: Model
  readonly update: (model: Model, message: Message) => Update.Return<Model, Message>
  readonly view: (model: Model, h: HtmlBuilder<Message>) => Html
}

const styles = stylex.create({
  phone: {
    borderRadius: "44px",
    overflow: "hidden",
    boxShadow: "0 0 0 10px #111, 0 24px 60px rgba(0, 0, 0, 0.25)",
    flexShrink: 0,
    position: "relative"
  },
  fold: { borderRadius: "28px" },
  tablet: { borderRadius: "24px" },
  scroll: { height: "100%", overflowY: "auto", position: "relative" },
  wide: { width: "100%", height: "100vh" },
  panel: { padding: "24px", minHeight: "100vh", boxSizing: "border-box" },
  row: { display: "flex", gap: "48px", padding: "32px", alignItems: "flex-start", flexWrap: "wrap" },
  tightRow: { gap: "28px" },
  label: {
    fontFamily: "system-ui, sans-serif",
    fontSize: "15px",
    fontWeight: 650,
    color: "#444",
    marginBottom: "18px",
    textAlign: "center"
  }
})

export type Device = "iphone" | "duo-closed" | "duo-open" | "galaxy-closed" | "galaxy-open" | "tablet"

export type Frame = "phone" | "small-phone" | Device | "wide" | "panel"

const element = (tag: string, className: string | undefined, style = ""): HTMLElement => {
  const node = document.createElement(tag)
  if (className !== undefined) node.setAttribute("class", className)
  if (style !== "") node.setAttribute("style", style)

  return node
}

export const devices: { readonly [device in Device]: readonly [number, number] } = {
  iphone: [390, 844],
  "duo-closed": [466, 678],
  "duo-open": [951, 669],
  "galaxy-closed": [412, 960],
  "galaxy-open": [750, 832],
  tablet: [1376, 1032]
}

const sizes: { readonly [frame in Frame]?: readonly [number, number] } = {
  ...devices,
  phone: devices.iphone,
  "small-phone": devices.iphone
}

const room = 80

const chromeOf = (frame: Frame): Chrome | undefined =>
  frame === "duo-closed" || frame === "duo-open" ? chromes[frame] : undefined

export const pageWidth = (device: Device): number => chromeOf(device)?.page[0] ?? devices[device][0]

const fit = (frame: Frame, width: number, height: number): number =>
  frame === "small-phone" ? 0.62 : Math.min(1, (window.innerWidth - room) / width, (window.innerHeight - room) / height)

const sizeOf = (frame: Frame): string => {
  const device = sizes[frame]
  if (device === undefined) return ""
  const [width, height] = device

  return `width: ${width}px; height: ${height}px; zoom: ${fit(frame, width, height)}; --screen-width: ${width}px`
}

const frameStyles = (frame: Frame) => {
  if (frame === "phone") return [styles.phone]
  if (frame === "small-phone") return [styles.phone]
  if (frame === "duo-open" || frame === "galaxy-open") return [styles.phone, styles.fold]
  if (frame === "tablet") return [styles.phone, styles.tablet]
  if (frame in devices) return [styles.phone]
  if (frame === "wide") return [styles.wide]

  return [styles.panel]
}

export const mount = <Model, Message extends { readonly _tag: string }>(
  program: Program<Model, Message>,
  appearance: Appearance,
  frame: Frame,
  id: string
): HTMLElement => {
  const root = element("div", stylex.props(...frameStyles(frame)).className, sizeOf(frame))
  const scroller = element("div", stylex.props(frame === "wide" ? styles.wide : styles.scroll).className)
  const chrome = chromeOf(frame)
  const container = element("div", undefined, "height: 100%")
  container.setAttribute("id", `${id}-${appearance.look}-${appearance.palette}-${appearance.mode}`)
  scroller.append(container)
  root.append(scroller)

  Runtime.embed(
    Runtime.makeElement({
      Model: program.Model,
      init: () => ({ model: program.model }),
      update: program.update,
      view: (model: Model, h: HtmlBuilder<Message>) => {
        const page = program.view(model, h)

        return Themed(h, { appearance, children: [chrome === undefined ? page : inBrowser(h, chrome, page)] })
      },
      container
    })
  )

  return root
}

export const labelled = (label: string, child: HTMLElement): HTMLElement => {
  const wrapper = element("div", undefined)
  const title = element("div", stylex.props(styles.label).className)
  title.append(label)
  wrapper.append(title, child)

  return wrapper
}

export const row = (children: ReadonlyArray<HTMLElement>, tight = false): HTMLElement => {
  const wrapper = element("div", stylex.props(styles.row, tight && styles.tightRow).className)
  wrapper.append(...children)

  return wrapper
}
