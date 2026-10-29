---
id: sl-e5ny
status: closed
deps: []
links: []
created: 2026-10-28T22:34:56Z
type: feature
priority: 2
assignee: Shane Keulen
parent: sl-e0az
---
# Slots in Habits and Wish Farm, and host-carried calls for slices


## Notes

**2026-10-28T23:35:19Z**

Framework part done: Slice.ts. A flow serves its slice API with Slice.serve(group, handlers) at /internal/slice (suite key required); its group uses .middleware(Slice.SliceCaller), which provides Slice.Caller { person } from the x-suite-person header the host sets. A host lists slices in its Life declaration (slices: ['rewards']); Life mounts POST /slices/<name>/rpc behind the session, which forwards the body to the flow with the key and the signed-in person (personOf(app, subject)); 503 when the flow isn't running. Peer url and key are read when the route is built. Life declarations also take internal routes (used by Wish Farm's FundCurrentWish). Still to do: the host page slots (FoldKit submodels) in Habits and Wish Farm.

**2026-10-29T00:03:39Z**

Host slots done. Habits: the habit sheet shows the reward slot for an existing habit (RewardSlot.habitActions with the habit's id, name and today); the page forwards the slot's messages as an OutMessage and the app keeps the slot's model in ui.rewards, lifting its commands back as GotRewards. Wish Farm: the plan page has the slot below the plan (RewardSlot.wishActions, a list of every reward), kept at app level; it goes through maskAmounts like everything else, with a Demo mode story. Both declare slices: ['rewards'] and add RewardsClient to their client resources. Stories cover the running, offered and unavailable states.
