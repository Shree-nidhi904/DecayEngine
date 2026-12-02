import { describe, expect, it } from "vitest"
import fc from "fast-check"
import { checkPolicy, DecayEngine, InMemoryAdapter } from "@decay-engine/engine"
import { DAY_MS, studyDungeonPolicy, type Fact, type FactPayload } from "./policy"
import {
  grownHalfLife, halfLifeOf, healthFromRecall, memoryPolicy, MAX_DIFFICULTY, MIN_DIFFICULTY, nextDifficulty,
  nextStability, recallAt, recallFromHealth, stabilityOf,
} from "./policy-memory"
import { policyFor, readModel, saveModel, MODEL_KEY } from "./policy-select"

// The memory model is FSRS-6 (docs/DHP_VALIDATION.md). Reference values below come from
// the official py-fsrs library (Scheduler with its default parameters), not from this code.

const T0 = Date.UTC(2026, 0, 1)
const payload = (knowledge: FactPayload["knowledge"]): FactPayload => ({ question: "q", answer: "a", why: "", knowledge })
const right = { kind: "review", correct: true } as const
const wrong = { kind: "review", correct: false } as const

function fact(over: Partial<Fact> & { halfLifeDays?: number; difficulty?: number } = {}): Fact {
  const { halfLifeDays = 5, difficulty = 5, ...rest } = over
  return {
    id: "x", payload: payload("shaky"), policyData: { halfLifeDays, difficulty }, health: 100, state: "alive",
    createdAt: T0, lastEventAt: T0, timesResurrected: 0, importance: 2, costMinutes: 2, ...rest,
  }
}

describe("memoryPolicy (FSRS-6)", () => {
  it("passes the engine's own policy check", () => {
    const r = checkPolicy(memoryPolicy, [payload("new"), payload("shaky"), payload("solid")], [right, wrong], T0)
    expect(r.failures).toEqual([])
    expect(r.passed).toBe(true)
  })

  it("matches py-fsrs: predicted recall", () => {
    expect(recallAt(5, 5)).toBeCloseTo(0.9, 12)
    expect(recallAt(30, 5)).toBeCloseTo(0.742717453487897, 12)
    expect(recallAt(100, 1)).toBeCloseTo(0.4923224255829389, 12)
  })

  it("matches py-fsrs: next stability after right and wrong answers", () => {
    expect(nextStability(5, 5, 0.8, true)).toBeCloseTo(30.74722420916093, 9)
    expect(nextStability(5, 5, 0.8, false)).toBeCloseTo(1.1243627496481425, 9)
    expect(nextStability(2, 7.5, 0.95, true)).toBeCloseTo(3.6465949070667314, 9)
    expect(nextStability(2, 7.5, 0.95, false)).toBeCloseTo(0.47666392335276503, 9)
    expect(nextStability(40, 3, 0.6, true)).toBeCloseTo(461.96712050670834, 9)
    expect(nextStability(40, 3, 0.6, false)).toBeCloseTo(4.436364573880234, 9)
  })

  it("matches py-fsrs: next difficulty", () => {
    expect(nextDifficulty(1, true)).toBeCloseTo(1, 12)
    expect(nextDifficulty(1, false)).toBeCloseTo(7.0269895692968385, 12)
    expect(nextDifficulty(5, true)).toBeCloseTo(4.9902283692968386, 12)
    expect(nextDifficulty(5, false)).toBeCloseTo(8.341762369296838, 12)
    expect(nextDifficulty(9.5, false)).toBeCloseTo(9.820881769296838, 12)
  })

  it("matches py-fsrs: init from the first rating (new = Again, shaky = Hard, solid = Good)", () => {
    const init = (k: FactPayload["knowledge"]) => memoryPolicy.init(payload(k), T0)
    expect(stabilityOf(init("new").halfLifeDays)).toBeCloseTo(0.212, 9)
    expect(init("new").difficulty).toBeCloseTo(6.4133, 9)
    expect(stabilityOf(init("shaky").halfLifeDays)).toBeCloseTo(1.2931, 9)
    expect(init("shaky").difficulty).toBeCloseTo(5.112170705601056, 9)
    expect(stabilityOf(init("solid").halfLifeDays)).toBeCloseTo(2.3065, 9)
    expect(init("solid").difficulty).toBeCloseTo(2.118103970459016, 9)
    expect(() => memoryPolicy.init({ ...payload("new"), knowledge: "expert" as unknown as FactPayload["knowledge"] }, T0)).toThrow(/"expert"/)
  })

  it("health is recall on the review-target scale: 100% -> 100, 90% -> 60 (weak), 70% -> 10 (dead)", () => {
    expect(healthFromRecall(1)).toBe(100)
    expect(healthFromRecall(0.9)).toBeCloseTo(60, 12)
    expect(healthFromRecall(0.7)).toBeCloseTo(10, 12)
    expect(healthFromRecall(0)).toBe(0)
    fc.assert(fc.property(fc.double({ min: 0, max: 1, noNaN: true }), (r) => {
      expect(recallFromHealth(healthFromRecall(r))).toBeCloseTo(r, 9)
    }))
  })

  it("halfLifeDays is the day the health bar halves, and a fresh fact goes weak exactly when recall reaches 90%", () => {
    const f = fact({ halfLifeDays: 8 })
    expect(memoryPolicy.healthAt(f, T0 + 8 * DAY_MS)).toBeCloseTo(50, 9)
    const s = stabilityOf(8)
    expect(memoryPolicy.healthAt(f, T0 + s * DAY_MS)).toBeCloseTo(60, 9)
    expect(halfLifeOf(stabilityOf(8))).toBeCloseTo(8, 12)
  })

  it("health never depends on how often the engine settles (memoryless decay from the stored health)", () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0.1, max: 400, noNaN: true }),
        fc.double({ min: 1, max: 100, noNaN: true }),
        fc.double({ min: 0, max: 90, noNaN: true }),
        fc.double({ min: 0, max: 90, noNaN: true }),
        (half, health, a, b) => {
          const f = fact({ halfLifeDays: half, health })
          const mid = T0 + a * DAY_MS
          const end = mid + b * DAY_MS
          const rebased = { ...f, health: memoryPolicy.healthAt(f, mid), lastEventAt: mid }
          expect(memoryPolicy.healthAt(rebased, end)).toBeCloseTo(memoryPolicy.healthAt(f, end), 6)
        }
      ),
      { numRuns: 300 }
    )
  })

  it("a right answer: health 100, a longer half-life, difficulty no higher; recall is the settled health's recall", () => {
    const f = fact({ halfLifeDays: 10, difficulty: 5 })
    const at = T0 + 6 * DAY_MS
    const r = memoryPolicy.applyEvent({ ...f, health: memoryPolicy.healthAt(f, at), lastEventAt: at }, right, at)
    expect(r.health).toBe(100)
    const recall = recallAt(6, stabilityOf(10))
    expect(r.policyData.halfLifeDays).toBeCloseTo(halfLifeOf(nextStability(stabilityOf(10), 5, recall, true)), 9)
    expect(r.policyData.halfLifeDays).toBeGreaterThan(10)
    expect(r.policyData.difficulty!).toBeLessThanOrEqual(5)
  })

  it("a wrong answer: health 45, a shorter half-life, a higher difficulty", () => {
    const r = memoryPolicy.applyEvent(fact({ halfLifeDays: 10, difficulty: 5 }), wrong, T0 + 6 * DAY_MS)
    expect(r.health).toBe(45)
    expect(r.policyData.halfLifeDays).toBeLessThan(10)
    expect(r.policyData.difficulty!).toBeGreaterThan(5)
  })

  it("spacing effect: a later right answer (lower recall) grows the half-life more, and full recall adds nothing", () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0.1, max: 3000, noNaN: true }),
        fc.double({ min: 1, max: 10, noNaN: true }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        (h, d, a, b) => {
          const late = grownHalfLife(h, d, Math.min(a, b))
          const early = grownHalfLife(h, d, Math.max(a, b))
          expect(late).toBeGreaterThanOrEqual(early * (1 - 1e-12))
        }
      ),
      { numRuns: 200 }
    )
    for (const h of [1, 5, 37.5, 180]) expect(grownHalfLife(h, 5, 1)).toBeCloseTo(h, 9)
  })

  it("facts saved by the standard policy (no difficulty) are read as difficulty 5", () => {
    const old = fact({ halfLifeDays: 10 })
    delete (old.policyData as { difficulty?: number }).difficulty
    expect(memoryPolicy.applyEvent(old, right, T0).policyData.difficulty).toBeCloseTo(nextDifficulty(5, true), 12)
  })

  it("an item without health (the autopsy sentences) counts as answered when due, at 90% recall", () => {
    const partial = { policyData: { halfLifeDays: 10 } } as Fact
    const expected = halfLifeOf(nextStability(stabilityOf(10), 5, 0.9, true))
    expect(memoryPolicy.applyEvent(partial, right, 0).policyData.halfLifeDays).toBeCloseTo(expected, 9)
  })

  it("keeps difficulty in 1..10 and the half-life positive and finite over any run of answers", () => {
    fc.assert(
      fc.property(fc.array(fc.tuple(fc.boolean(), fc.double({ min: 0, max: 400, noNaN: true })), { maxLength: 60 }), (steps) => {
        let f = fact({ halfLifeDays: 5, difficulty: 5 })
        let now = T0
        for (const [correct, gapDays] of steps) {
          now += gapDays * DAY_MS
          const health = memoryPolicy.healthAt(f, now)
          if (health < 10) continue
          const r = memoryPolicy.applyEvent({ ...f, health }, { kind: "review", correct }, now)
          f = { ...f, health: r.health, policyData: r.policyData, lastEventAt: now }
          expect(Number.isFinite(f.policyData.halfLifeDays)).toBe(true)
          expect(f.policyData.halfLifeDays).toBeGreaterThan(0)
          expect(f.policyData.difficulty!).toBeGreaterThanOrEqual(MIN_DIFFICULTY)
          expect(f.policyData.difficulty!).toBeLessThanOrEqual(MAX_DIFFICULTY)
        }
      })
    )
  })

  it("nextDueAt: null when dead, now when weak, otherwise the moment health reaches 60", () => {
    expect(memoryPolicy.nextDueAt(fact({ state: "dead", health: 5 }), T0)).toBeNull()
    const f = fact({ halfLifeDays: 5 })
    const due = memoryPolicy.nextDueAt(f, T0)!
    expect((due - T0) / DAY_MS).toBeCloseTo(stabilityOf(5), 9)
    expect(memoryPolicy.healthAt(f, due)).toBeCloseTo(60, 9)
    const late = T0 + 10 * DAY_MS
    expect(memoryPolicy.nextDueAt(f, late)).toBe(late)
    expect(memoryPolicy.nextDueAt(fact({ health: 45 }), T0)).toBe(T0)
  })

  it("resurrect: a right answer succeeds and keeps the policy data; a wrong one is refused with the reason", () => {
    const dead = fact({ state: "dead", health: 5, halfLifeDays: 7, difficulty: 8 })
    expect(memoryPolicy.resurrect(dead, right, T0)).toEqual({ ok: true })
    expect(memoryPolicy.resurrect(dead, wrong, T0)).toEqual({ ok: false, reason: "You got it wrong. The fact stays dead." })
  })

  it("runs on the real engine, and switching policy keeps saved facts loadable", () => {
    const adapter = new InMemoryAdapter()
    const a = new DecayEngine(studyDungeonPolicy, adapter, () => "f1")
    a.addItem({ payload: payload("shaky"), importance: 2, costMinutes: 2 }, T0)
    a.tend("f1", right, T0 + 4 * DAY_MS)
    const b = new DecayEngine(memoryPolicy, adapter, () => "unused")
    expect(b.view(T0 + 5 * DAY_MS)[0]!.policyData.halfLifeDays).toBe(10)
    b.tend("f1", right, T0 + 12 * DAY_MS)
    expect(b.view(T0 + 12 * DAY_MS)[0]!.policyData.halfLifeDays).toBeGreaterThan(10)
  })

  it("switching back: the standard policy drops difficulty on the next answer, and the memory model then reads it as 5", () => {
    const r = studyDungeonPolicy.applyEvent(fact({ halfLifeDays: 5, difficulty: 8 }), right, T0)
    expect(r.policyData).toEqual({ halfLifeDays: 10 })
  })
})

describe("policy selection", () => {
  it("defaults to doubling, saves memory, and removes the key for doubling", () => {
    const store = new Map<string, string>()
    const s = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) }
    expect(readModel(s)).toBe("doubling")
    expect(saveModel(s, "memory")).toBe(true)
    expect(store.get(MODEL_KEY)).toBe("memory")
    expect(readModel(s)).toBe("memory")
    saveModel(s, "doubling")
    expect(readModel(s)).toBe("doubling")
    expect(policyFor("memory")).toBe(memoryPolicy)
    expect(policyFor("doubling")).toBe(studyDungeonPolicy)
  })
  it("survives storage that throws", () => {
    const bad = { getItem: () => { throw new Error("no") }, setItem: () => { throw new Error("no") }, removeItem: () => { throw new Error("no") } }
    expect(readModel(bad)).toBe("doubling")
    expect(saveModel(bad, "memory")).toBe(false)
  })
})
