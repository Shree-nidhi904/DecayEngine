// Imports the built package the way a user would and runs one item through it.
import { DecayEngine, InMemoryAdapter, checkPolicy } from "./dist/index.js"

const DAY = 86_400_000
const milk = {
  thresholds: { weak: 40, dead: 10 },
  init: () => ({}),
  healthAt: (item, now) => Math.max(0, item.health - ((now - item.lastEventAt) / (item.payload.shelfLifeDays * DAY)) * 100),
  applyEvent: (item) => ({ health: 60, policyData: item.policyData }),
  nextDueAt: (item) => item.lastEventAt + ((item.health - 40) / 100) * item.payload.shelfLifeDays * DAY,
  resurrect: () => ({ ok: false, reason: "It has gone off." }),
}
const t0 = Date.UTC(2026, 0, 1)
const check = checkPolicy(milk, [{ label: "Milk", shelfLifeDays: 7 }], [{ kind: "freeze" }], t0)
if (!check.passed) throw new Error("checkPolicy failed: " + check.failures.join("; "))
let n = 0
const engine = new DecayEngine(milk, new InMemoryAdapter(), () => `milk-${++n}`)
engine.addItem({ payload: { label: "Milk", shelfLifeDays: 7 }, importance: 2, costMinutes: 1 }, t0)
const later = t0 + 5 * DAY
const [item] = engine.view(later)
if (item.state !== "weak") throw new Error(`expected weak on day 5, got ${item.state}`)
const plan = engine.triage(20, later)
if (plan.picks.length !== 1) throw new Error("expected Triage to pick the milk")
console.log(`smoke ok: day 5 health ${Math.round(item.health)}, ${item.state}; Triage picks ${plan.picks.length}`)
