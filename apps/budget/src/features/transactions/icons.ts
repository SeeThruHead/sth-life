import { Effect, Option, Schema } from "effect"
import type * as Action from "@sth-life/framework/Action.ts"
import { Outbox } from "@sth-life/framework/Outbox.ts"
import { Actor } from "@sth-life/kernel/Actor.ts"
import type { FetchSiteIcons } from "./contract.ts"
import { HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http"
import { DeliveryFailed, defineTopic, deliverer } from "@sth-life/framework/Outbox.ts"
import { Transactions } from "../../domains/transactions/Transactions.ts"
import { iconCandidates, siteImageOf } from "../../domains/transactions/QuickEntry.ts"
import { Domain } from "../../domains/transactions/QuickEntry.ts"
import { UserId } from "../../kernel/Ids.ts"

const fetching = defineTopic("transactions.site-icon", Schema.Struct({ userId: UserId, domain: Domain }))

const waitAtMost = "8 seconds"

const browserLike = {
  "user-agent":
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15",
  accept: "text/html,image/avif,image/webp,image/png,image/*;q=0.8,*/*;q=0.5",
  "accept-language": "en-CA,en;q=0.9"
}

const get = (client: HttpClient.HttpClient, url: string) =>
  client.execute(HttpClientRequest.get(url).pipe(HttpClientRequest.setHeaders(browserLike)))

const imageAt = (client: HttpClient.HttpClient, url: string) =>
  get(client, url).pipe(
    Effect.flatMap(HttpClientResponse.filterStatusOk),
    Effect.flatMap((response) =>
      Effect.map(response.arrayBuffer, (buffer) =>
        siteImageOf(response.headers["content-type"] ?? "", new Uint8Array(buffer))
      )
    ),
    Effect.flatMap(Effect.fromOption),
    Effect.timeout(waitAtMost)
  )

export const fetchSiteIcon = Effect.fn("SiteIcons.fetch")(function* (domain: Domain) {
  const client = yield* HttpClient.HttpClient

  const pageAt = (url: string) =>
    get(client, url).pipe(
      Effect.flatMap(HttpClientResponse.filterStatusOk),
      Effect.flatMap((response) => response.text),
      Effect.timeout(waitAtMost)
    )

  const page = yield* Effect.firstSuccessOf([pageAt(`https://${domain}/`), pageAt(`https://www.${domain}/`)]).pipe(
    Effect.mapError((cause) => new DeliveryFailed({ message: `${domain} didn't answer: ${String(cause)}` }))
  )

  const candidates = [
    ...iconCandidates(domain, page),
    `https://www.${domain}/apple-touch-icon.png`,
    `https://www.${domain}/favicon.ico`
  ]

  return yield* Effect.option(Effect.firstSuccessOf(candidates.map((url) => imageAt(client, url))))
})

export const fetchSiteIcons = Effect.fnUntraced(function* (input: Action.Input<typeof FetchSiteIcons>) {
  const actor = yield* Actor
  const transactions = yield* Transactions
  const outbox = yield* Outbox
  const kept = (yield* transactions.siteIcons(actor.userId)).map((icon) => icon.domain)
  const wanted = [...new Set(input.domains)].filter((domain) => !kept.includes(domain))

  yield* Effect.forEach(wanted, (domain) => outbox.enqueue(fetching, { userId: actor.userId, domain }), {
    discard: true
  })
})

export const iconFetching = Effect.map(Effect.context<Transactions | HttpClient.HttpClient>(), (context) => [
  deliverer(fetching, (job) =>
    Effect.gen(function* () {
      const transactions = yield* Transactions
      const found = yield* fetchSiteIcon(job.domain)

      if (Option.isNone(found)) return
      yield* transactions.keepSiteIcon(job.userId, { domain: job.domain, image: found.value })
    }).pipe(Effect.provideContext(context))
  )
])
