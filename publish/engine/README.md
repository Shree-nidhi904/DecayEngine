# decay-engine

One engine for things that fade. You describe how one kind of thing decays; the engine gives you health, states (alive, weak, dead, back again), history, a forecast, an exact "what should I save in 20 minutes?" triage and an autopsy of anything that died.

No runtime dependencies, no UI, and no clock reads: every call takes the time as an argument, so results are deterministic and you can look into the future without saving anything.

Two apps run on it unchanged: [Study Dungeon](https://decay-engine-study-dungeon.pages.dev) (facts that fade on a half-life) and [Ghosted](https://decay-engine-ghosted.pages.dev) (friendships that fade in a straight line). Try your own rules with no code in [Policy Lab](https://decay-engine-lab.pages.dev).

## Install

```bash
npm install decay-engine
```

## Quick start

A **policy** is two thresholds and five small pure functions. Here, a carton of milk that fades in a straight line over its shelf life:

```ts
import { DecayEngine, InMemoryAdapter, type DecayPolicy } from "decay-engine"

const DAY = 86_400_000
type Milk = { label: string; shelfLifeDays: number }

const milk: DecayPolicy<Milk, Record<string, never>, { kind: "freeze" }> = {
  thresholds: { weak: 40, dead: 10 },
  init: () => ({}),
  healthAt: (item, now) =>
    Math.max(0, item.health - ((now - item.lastEventAt) / (item.payload.shelfLifeDays * DAY)) * 100),
  applyEvent: (item) => ({ health: 60, policyData: item.policyData }),
  nextDueAt: (item) => item.lastEventAt + ((item.health - 40) / 100) * item.payload.shelfLifeDays * DAY,
  resurrect: () => ({ ok: false, reason: "It has gone off." }),
}

const engine = new DecayEngine(milk, new InMemoryAdapter(), () => crypto.randomUUID())
const now = Date.now()
engine.addItem({ payload: { label: "Milk", shelfLifeDays: 7 }, importance: 2, costMinutes: 1 }, now)

engine.view(now + 5 * DAY)      // every item with its health and state, five days ahead
engine.triage(20, now)          // the best set to tend in 20 minutes (an exact 0/1 knapsack)
engine.forecast(now, 30 * DAY)  // what will go weak or die in the next 30 days
```

In a browser, `new LocalStorageAdapter("milk")` keeps items between visits.

## The policy

| Member | Job |
|---|---|
| `thresholds` | `{ weak, dead }`, with `0 < dead < weak ≤ 100` |
| `init(payload, now)` | Starting data for a new item |
| `healthAt(item, now)` | Health from 0 to 100 at `now`. Must never rise between events |
| `applyEvent(item, event, now)` | New health and data after the item is tended |
| `nextDueAt(item, now)` | When it next needs attention, or `null` |
| `resurrect(item, event, now)` | `{ ok: true }` or `{ ok: false, reason }` for a dead item |

`checkPolicy(policy, samplePayloads, sampleEvents, startTime)` tests a policy's rules before you use it.

The full guide is [Adding a policy](https://github.com/Shree-nidhi904/DecayEngine/blob/main/docs/ADDING_A_POLICY.md).

## Licence

MIT
