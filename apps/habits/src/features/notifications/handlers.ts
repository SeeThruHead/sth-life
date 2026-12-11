import * as Transport from "@sth-life/framework/Transport.ts"
import { NotificationsApi, NotificationsTools } from "./contract.ts"
import { Effect } from "effect"
import { Notifications } from "../../domains/notifications/Notifications.ts"
import { NoPushDevices, testNotice } from "@sth-life/habits-domain/notifications/Push.ts"
import * as Handler from "@sth-life/framework/Handler.ts"
import { Outbox } from "@sth-life/framework/Outbox.ts"
import { Actor } from "@sth-life/kernel/Actor.ts"
import { DisablePush, EnablePush, GetPushKey, SendTestNotification } from "./contract.ts"

export const getPushKey = Handler.make(
  GetPushKey,
  Effect.fnUntraced(function* (input) {
    const actor = yield* Actor
    const notifications = yield* Notifications
    const devices = yield* notifications.devices(actor.userId)

    return {
      key: notifications.publicKey,
      known: devices.some((device) => device.subscription.endpoint === input.endpoint)
    }
  })
)

export const enablePush = Handler.make(
  EnablePush,
  Effect.fnUntraced(function* (subscription) {
    const actor = yield* Actor
    const notifications = yield* Notifications

    yield* notifications.enable(actor.userId, subscription)
  })
)

export const disablePush = Handler.make(
  DisablePush,
  Effect.fnUntraced(function* (input) {
    const actor = yield* Actor
    const notifications = yield* Notifications

    yield* notifications.disable(actor.userId, input.endpoint)
  })
)

export const sendTestNotification = Handler.make(
  SendTestNotification,
  Effect.fnUntraced(function* (input) {
    const actor = yield* Actor
    const notifications = yield* Notifications
    const outbox = yield* Outbox

    const devices = yield* notifications.devices(actor.userId)

    if (devices.length === 0) return yield* new NoPushDevices({})
    const notice = testNotice(input.body)

    yield* Effect.forEach(devices, (device) => outbox.enqueue(Notifications.push, { deviceId: device.id, notice }), {
      discard: true
    })

    return { devices: devices.length }
  })
)

export const NotificationsHandlers = NotificationsApi.toLayer({
  GetPushKey: getPushKey.run,
  EnablePush: enablePush.run,
  DisablePush: disablePush.run,
  SendTestNotification: sendTestNotification.run
})

export const NotificationsToolHandlers = NotificationsTools.toLayer(
  Effect.all({
    SendTestNotification: Transport.tool(sendTestNotification)
  })
)
