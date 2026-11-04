import { Toolkit } from "effect/ai"
import { RpcGroup } from "effect/rpc"
import { Schema } from "effect"
import {
  InvalidPushKeys,
  NoPushDevices,
  NoticeBody,
  PushEndpoint,
  PushSubscription,
  VapidPublicKey
} from "@sth-life/habits-domain/notifications/Push.ts"
import * as Action from "@sth-life/framework/Action.ts"

export const GetPushKey = Action.query("GetPushKey", {
  description:
    "The key a browser subscribes to notifications with, and whether the browser with the given push endpoint already gets them.",
  input: { endpoint: Schema.optionalKey(PushEndpoint) },
  success: Schema.Struct({ key: VapidPublicKey, known: Schema.Boolean }),
  error: Schema.Never
})

export const EnablePush = Action.command("EnablePush", {
  description:
    "Turn on notifications for one browser or Home Screen app, using the push subscription that browser created with the key from GetPushKey.",
  input: PushSubscription.fields,
  success: Schema.Void,
  error: InvalidPushKeys
})

export const DisablePush = Action.command("DisablePush", {
  description: "Stop sending notifications to one browser, named by its push endpoint.",
  input: { endpoint: PushEndpoint },
  success: Schema.Void,
  error: Schema.Never
})

export const SendTestNotification = Action.command("SendTestNotification", {
  description:
    "Send a notification to every device that has notifications turned on, to check they arrive. The body is optional.",
  input: { body: Schema.optionalKey(NoticeBody) },
  success: Schema.Struct({ devices: Schema.Int }),
  error: NoPushDevices
})

export const NotificationsApi = RpcGroup.make(GetPushKey.rpc, EnablePush.rpc, DisablePush.rpc, SendTestNotification.rpc)

export const NotificationsTools = Toolkit.make(SendTestNotification.tool)
