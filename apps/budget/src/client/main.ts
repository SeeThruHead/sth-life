import "@fontsource-variable/nunito"
import "@fontsource-variable/inter"
import "@fontsource-variable/fraunces"
import "./base.css"
import { Duration, Effect, Layer, Schema, Stream } from "effect"
import { Runtime } from "foldkit"
import * as Subscription from "foldkit/subscription"
import * as UnsavedGuard from "@sth-life/framework/client/UnsavedGuard.ts"
import { ApiClient } from "./api/ApiClient.ts"
import { AuthClient } from "@sth-life/framework/client/api/AuthClient.ts"
import { AppVersion } from "@sth-life/framework/client/api/AppVersion.ts"
import { TimeTravel } from "@sth-life/framework/client/api/TimeTravel.ts"
import * as Demo from "@sth-life/framework/client/Demo.ts"
import { LocalStore } from "@sth-life/framework/client/api/LocalStore.ts"
import * as BrowserStore from "./api/LocalStore.browser.ts"
import { UserId } from "../kernel/Ids.ts"
import { BrowserCrypto } from "@effect/platform-browser"
import * as Telemetry from "@sth-life/framework/client/api/Telemetry.ts"
import { crashHandling } from "@sth-life/framework/client/Crash.ts"
import { title, view } from "./app/AppView.ts"
import { Message } from "./app/messages.ts"
import { Model, initial, savingIn } from "./app/model.ts"
import * as LocalDays from "./api/LocalDays.ts"
import * as UndoHistory from "./api/History.ts"
import { commands } from "./lib/keymap.ts"
import * as Keymap from "@sth-life/framework/Keymap.ts"
import { Configuration } from "../domains/configuration/Configuration.ts"
import { Transactions } from "../domains/transactions/Transactions.ts"
import type { Model as AppModel } from "./app/model.ts"
import { init, update } from "./app/update.ts"
import type { Phone } from "./app/update.ts"
import { StoreId } from "@sth-life/kernel/Ids.ts"
import { openStoreOf } from "./lib/budgets.ts"

const origin = globalThis.location.origin

const Phone = Layer.mergeAll(Configuration.layer, Transactions.layer, LocalDays.layer).pipe(
  Layer.provide(LocalStore.stores),
  Layer.provideMerge(BrowserStore.layer),
  Layer.provideMerge(BrowserCrypto.layer)
)

const signedIn = (model: AppModel): { readonly userId: UserId | null } => ({
  userId: model.session._tag === "Ready" ? model.session.data.profile.profile.userId : null
})

const openStore = (model: AppModel): { readonly storeId: StoreId | null } => ({
  storeId: model.session._tag === "Ready" ? openStoreOf(model.session.data.budgets) : null
})

const whenOpen = <A>(storeId: StoreId | null, stream: (storeId: StoreId) => Stream.Stream<A, never, Phone>) =>
  storeId === null ? Stream.empty : stream(storeId)

const whenSignedIn = <A>(userId: UserId | null, stream: (userId: UserId) => Stream.Stream<A, never, Phone>) =>
  userId === null ? Stream.empty : stream(userId)

const typingTags: ReadonlySet<string> = new Set(["INPUT", "TEXTAREA", "SELECT"])

const typingIn = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement && (target.isContentEditable || typingTags.has(target.tagName))

const keyed = (bindings: ReadonlyArray<Keymap.Bound>, pending: ReadonlyArray<string>) =>
  Stream.fromEventListener<KeyboardEvent>(document, "keydown").pipe(
    Stream.map((event) => ({ event, step: Keymap.step(bindings, pending, event, typingIn(event.target)) })),
    Stream.filter(({ step }) => step._tag !== "Ignored"),
    Stream.tap(({ event }) => Effect.sync(() => event.preventDefault())),
    Stream.map(({ step }) =>
      Message.Keyed({
        pending: step._tag === "Waiting" ? step.pending : [],
        command: step._tag === "Ran" ? step.command : null
      })
    )
  )

const keyState = (model: AppModel) => ({
  ...signedIn(model),
  pending: model.keyPending,
  paused: model.palette !== null,
  keys: model.session._tag === "Ready" ? model.session.data.profile.profile.preferences.keys : {}
})

const subscriptions = Subscription.make<AppModel, Message, Phone>()((entry) => ({
  keys: entry(
    {
      userId: Schema.NullOr(UserId),
      pending: Schema.Array(Schema.String),
      paused: Schema.Boolean,
      keys: Keymap.Keys
    },
    {
      modelToDependencies: keyState,
      dependenciesToStream: ({ userId, pending, paused, keys }) =>
        paused ? Stream.empty : whenSignedIn(userId, () => keyed(Keymap.bound(commands, keys), pending))
    }
  ),
  connection: entry(
    { storeId: Schema.NullOr(StoreId) },
    {
      modelToDependencies: openStore,
      dependenciesToStream: ({ storeId }) =>
        whenOpen(storeId, (store) =>
          Stream.unwrap(Effect.map(LocalStore, (local) => local.online(store))).pipe(
            Stream.changes,
            Stream.map((online) => Message.ConnectionChanged({ online }))
          )
        )
    }
  ),
  stored: entry(
    { storeId: Schema.NullOr(StoreId) },
    {
      modelToDependencies: openStore,
      dependenciesToStream: ({ storeId }) =>
        whenOpen(storeId, (store) =>
          Stream.unwrap(Effect.map(LocalStore, (local) => local.changes(store))).pipe(
            Stream.debounce(Duration.millis(150)),
            Stream.map(() => Message.StoreChanged())
          )
        )
    }
  ),
  unsaved: entry(
    { saving: Schema.Boolean },
    {
      modelToDependencies: (model) => ({
        saving: model.session._tag === "Ready" && savingIn(model.session.ui)
      }),
      dependenciesToStream: ({ saving }) => UnsavedGuard.whileSaving<Message>(saving)
    }
  ),
  resize: entry(
    {},
    {
      modelToDependencies: () => ({}),
      dependenciesToStream: () =>
        Stream.fromEventListener(globalThis, "resize").pipe(
          Stream.map(() => Message.Resized({ width: globalThis.innerWidth }))
        )
    }
  ),
  visible: entry(
    {},
    {
      modelToDependencies: () => ({}),
      dependenciesToStream: () =>
        Stream.merge(
          Stream.fromEventListener(document, "visibilitychange").pipe(
            Stream.filter(() => document.visibilityState === "visible")
          ),
          Stream.fromEventListener(globalThis, "online")
        ).pipe(Stream.map(() => Message.Resumed()))
    }
  ),
  hidden: entry(
    {},
    {
      modelToDependencies: () => ({}),
      dependenciesToStream: () =>
        Stream.merge(
          Stream.fromEventListener(document, "visibilitychange").pipe(
            Stream.filter(() => document.visibilityState === "hidden")
          ),
          Stream.fromEventListener(globalThis, "pagehide")
        ).pipe(Stream.map(() => Message.Hidden()))
    }
  )
}))

Runtime.run(
  Runtime.makeApplication({
    Model,
    init: () =>
      init(
        initial(
          globalThis.innerWidth,
          origin,
          import.meta.env["VITE_POCKET_ID"] === "true",
          Demo.isOn(globalThis.localStorage),
          /Mac|iPhone|iPad/.test(globalThis.navigator.userAgent)
        )
      ),
    update,
    devTools: { Message },
    view: (model, h) => ({ title, body: view(model, h) }),
    crash: crashHandling(origin, "budget-web", title),
    subscriptions,
    container: document.getElementById("app"),
    resources: Layer.mergeAll(
      ApiClient.layer(origin),
      AuthClient.layer(origin),
      AppVersion.layer(origin),
      TimeTravel.withClock(origin),
      UndoHistory.layer,
      Phone,
      Telemetry.layer(origin, "budget-web")
    )
  })
)
