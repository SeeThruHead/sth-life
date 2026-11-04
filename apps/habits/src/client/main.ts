import "@fontsource-variable/nunito"
import "@fontsource-variable/inter"
import "@fontsource-variable/fraunces"
import "./base.css"
import { Effect, Layer, Schema, Stream } from "effect"
import { Runtime } from "foldkit"
import * as Subscription from "foldkit/subscription"
import { ApiClient } from "./api/ApiClient.ts"
import { AuthClient } from "@sth-life/framework/client/api/AuthClient.ts"
import { AppVersion } from "@sth-life/framework/client/api/AppVersion.ts"
import { BrowserPush } from "./api/BrowserPush.ts"
import { LocalLog } from "./api/LocalLog.ts"
import * as LocalDays from "./api/LocalDays.ts"
import { LocalStore } from "@sth-life/framework/client/api/LocalStore.ts"
import * as BrowserStore from "./api/LocalStore.browser.ts"
import { Catalogue } from "../domains/catalogue/Catalogue.ts"
import { Dashboards } from "../domains/dashboards/Dashboards.ts"
import { Tracking } from "../domains/tracking/Tracking.ts"
import { UserId } from "@sth-life/habits-domain/Ids.ts"
import { readStore } from "./app/commands.ts"
import { BrowserCrypto } from "@effect/platform-browser"
import * as Telemetry from "@sth-life/framework/client/api/Telemetry.ts"
import { crashHandling } from "@sth-life/framework/client/Crash.ts"
import { view } from "./app/AppView.ts"
import { Message } from "./app/messages.ts"
import { Model, initial } from "./app/model.ts"
import type { Model as AppModel } from "./app/model.ts"
import { init, update } from "./app/update.ts"
import type { Phone } from "./app/update.ts"
import { ownStore } from "@sth-life/kernel/Ids.ts"

const origin = globalThis.location.origin

const Phone = Layer.mergeAll(Catalogue.layer, Tracking.layer, Dashboards.layer, LocalDays.layer).pipe(
  Layer.provide(LocalStore.stores),
  Layer.provideMerge(BrowserStore.layer),
  Layer.provideMerge(LocalLog.browser),
  Layer.provideMerge(BrowserCrypto.layer)
)

const signedIn = (model: AppModel): { readonly userId: UserId | null } => ({
  userId: model.session._tag === "Ready" ? model.session.data.profile.profile.userId : null
})

const whenSignedIn = <A>(userId: UserId | null, stream: (userId: UserId) => Stream.Stream<A, never, Phone>) =>
  userId === null ? Stream.empty : stream(userId)

const subscriptions = Subscription.make<AppModel, Message, Phone>()((entry) => ({
  store: entry(
    { userId: Schema.NullOr(UserId) },
    {
      modelToDependencies: signedIn,
      dependenciesToStream: ({ userId }) =>
        whenSignedIn(userId, (user) =>
          Stream.unwrap(Effect.map(LocalStore, (local) => local.changes(ownStore(user)))).pipe(
            Stream.debounce("40 millis"),
            Stream.mapEffect(() => Effect.orDie(readStore).pipe(Effect.withTracerEnabled(false))),
            Stream.map((data) => Message.StoreChanged(data))
          )
        )
    }
  ),
  connection: entry(
    { userId: Schema.NullOr(UserId) },
    {
      modelToDependencies: signedIn,
      dependenciesToStream: ({ userId }) =>
        whenSignedIn(userId, (user) =>
          Stream.unwrap(Effect.map(LocalStore, (local) => local.online(ownStore(user)))).pipe(
            Stream.changes,
            Stream.map((online) => Message.ConnectionChanged({ online }))
          )
        )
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
  ticking: entry(
    {},
    {
      modelToDependencies: () => ({}),
      dependenciesToStream: () =>
        Stream.tick("1 minute").pipe(
          Stream.filter(() => document.visibilityState === "visible"),
          Stream.map(() => Message.Ticked())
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
    init: () => init(initial(globalThis.innerWidth, origin, import.meta.env["VITE_POCKET_ID"] === "true")),
    update,
    devTools: { Message },
    view: (model, h) => ({ title: "habits", body: view(model, h) }),
    crash: crashHandling(origin, "habits-web", "habits"),
    subscriptions,
    container: document.getElementById("app"),
    resources: Layer.mergeAll(
      ApiClient.layer(origin),
      AuthClient.layer(origin),
      AppVersion.layer(origin),
      BrowserPush.layer,
      Phone,
      BrowserCrypto.layer,
      Telemetry.layer(origin, "habits-web")
    )
  })
)
