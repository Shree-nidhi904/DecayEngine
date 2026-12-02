// Study Dungeon's second decay policy: the "memory model", now FSRS-6.
//
// FSRS-6 is the open-source memory model of the open-spaced-repetition project.
// The equations and the default parameters are ported from py-fsrs
// (fsrs/scheduler.py, MIT licence). It was chosen by a held-out test on
// 165,020 learners' reviews (docs/DHP_VALIDATION.md): with its published
// defaults it predicted recall far better than this app's earlier rules.
//
// Each fact keeps a stability S (days until predicted recall falls to 90%) and
// a difficulty D (1 to 10, learned from the user's own answers). Predicted recall
// after t days is R = (1 + FACTOR * t / S) ^ -DECAY: it falls fast at first and
// then slowly, as real forgetting does.
//
// Health is predicted recall on a review-target scale, so the creatures, the
// thresholds (weak below 60, dead below 10) and the wording stay the same:
//   recall 100% -> health 100, 90% (FSRS's usual review target) -> 60, 70% -> 10.
// A wrong answer still sets health to 45, as in the standard rule: that is
// gameplay, not FSRS (FSRS restarts recall at 100% after any review). The fact
// then decays along its new curve from the point where it shows 45 (84% recall).
//
// The engine stores health as of lastEventAt and re-bases it whenever it
// settles an item, so health must decay "memorylessly": from the stored health
// the policy finds how far along the fact's curve it is, and continues from
// there. Settling more or less often never changes the curve (tested).
//
// Data shape: { halfLifeDays, difficulty }, the same as the standard policy, so
// saved facts work under either policy. Here halfLifeDays means "days until the
// health bar halves from 100", which is a fixed multiple of S.
//
// Pure and synchronous: no clock reads, no side effects (engine-boundary.md).

import type { DecayPolicy } from "@decay-engine/engine"
import {
  DAY_MS,
  HEALTH_AFTER_RIGHT,
  HEALTH_AFTER_WRONG,
  THRESHOLDS,
  type Fact,
  type FactPayload,
  type FactPolicyData,
  type Knowledge,
  type ReviewEvent,
} from "./policy"

/** py-fsrs DEFAULT_PARAMETERS (FSRS-6), w0 to w20. */
export const FSRS6 = [
  0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796, 1.4835, 0.0614, 0.2629, 1.6483,
  0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542,
] as const

const w = FSRS6
const DECAY = w[20]
const FACTOR = Math.pow(0.9, -1 / DECAY) - 1

export const MIN_DIFFICULTY = 1
export const MAX_DIFFICULTY = 10
/** Difficulty for a fact saved by the standard policy, which keeps none. */
export const DEFAULT_DIFFICULTY = 5

/** Predicted recall that health 60 (weak) and health 10 (dead) stand for. */
export const RECALL_AT_WEAK = 0.9
export const RECALL_AT_DEAD = 0.7

const MIN_STABILITY = 0.01
const MAX_STABILITY = 3650

/** FSRS ratings used here: a wrong answer is Again (1), a right one Good (3). */
type Rating = 1 | 2 | 3
const FIRST_RATING: Record<Knowledge, Rating> = { new: 1, shaky: 2, solid: 3 }

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x))

/** Predicted recall (0 to 1) after `days` with stability `stability`. */
export function recallAt(days: number, stability: number): number {
  return Math.pow(1 + (FACTOR * days) / stability, -DECAY)
}

/** Days until predicted recall falls to `recall`. */
function daysUntilRecall(recall: number, stability: number): number {
  return (stability * (Math.pow(recall, -1 / DECAY) - 1)) / FACTOR
}

/** Health (0 to 100) for a predicted recall, on the review-target scale. */
export function healthFromRecall(recall: number): number {
  const r = clamp(recall, 0, 1)
  if (r >= RECALL_AT_WEAK) return THRESHOLDS.weak + ((r - RECALL_AT_WEAK) / (1 - RECALL_AT_WEAK)) * (100 - THRESHOLDS.weak)
  if (r >= RECALL_AT_DEAD) return THRESHOLDS.dead + ((r - RECALL_AT_DEAD) / (RECALL_AT_WEAK - RECALL_AT_DEAD)) * (THRESHOLDS.weak - THRESHOLDS.dead)
  return (r / RECALL_AT_DEAD) * THRESHOLDS.dead
}

/** The predicted recall a health value stands for (the inverse of healthFromRecall). */
export function recallFromHealth(health: number): number {
  const h = clamp(health, 0, 100)
  if (h >= THRESHOLDS.weak) return RECALL_AT_WEAK + ((h - THRESHOLDS.weak) / (100 - THRESHOLDS.weak)) * (1 - RECALL_AT_WEAK)
  if (h >= THRESHOLDS.dead) return RECALL_AT_DEAD + ((h - THRESHOLDS.dead) / (THRESHOLDS.weak - THRESHOLDS.dead)) * (RECALL_AT_WEAK - RECALL_AT_DEAD)
  return (h / THRESHOLDS.dead) * RECALL_AT_DEAD
}

/** halfLifeDays per day of stability: the health bar halves (100 -> 50) at this multiple of S. */
export const HALF_LIFE_PER_STABILITY = daysUntilRecall(recallFromHealth(50), 1)

export function stabilityOf(halfLifeDays: number): number {
  return clamp(halfLifeDays / HALF_LIFE_PER_STABILITY, MIN_STABILITY, MAX_STABILITY)
}

export function halfLifeOf(stability: number): number {
  return clamp(stability, MIN_STABILITY, MAX_STABILITY) * HALF_LIFE_PER_STABILITY
}

function initialDifficulty(rating: number): number {
  return w[4] - Math.exp(w[5] * (rating - 1)) + 1
}

/** FSRS next difficulty: a right answer lowers it a little, a wrong one raises it, both pulled towards the mean. */
export function nextDifficulty(difficulty: number, correct: boolean): number {
  const rating = correct ? 3 : 1
  const delta = -(w[6] * (rating - 3))
  const damped = difficulty + ((10 - difficulty) * delta) / 9
  return clamp(w[7] * initialDifficulty(4) + (1 - w[7]) * damped, MIN_DIFFICULTY, MAX_DIFFICULTY)
}

/** FSRS next stability, from the old stability and difficulty and the recall at the moment of the answer. */
export function nextStability(stability: number, difficulty: number, recall: number, correct: boolean): number {
  const r = clamp(recall, 0, 1)
  const s = correct
    ? stability * (1 + Math.exp(w[8]) * (11 - difficulty) * Math.pow(stability, -w[9]) * (Math.exp((1 - r) * w[10]) - 1))
    : Math.min(
        w[11] * Math.pow(difficulty, -w[12]) * (Math.pow(stability + 1, w[13]) - 1) * Math.exp((1 - r) * w[14]),
        stability / Math.exp(w[17] * w[18])
      )
  return clamp(s, MIN_STABILITY, MAX_STABILITY)
}

/**
 * The half-life after a right answer, when `recalled` (0 to 1) of the fact was
 * still there at the review. Used for the worked example in Settings.
 */
export function grownHalfLife(halfLifeDays: number, difficulty: number, recalled: number): number {
  return halfLifeOf(nextStability(stabilityOf(halfLifeDays), difficulty, recalled, true))
}

const difficultyOf = (item: Fact) => item.policyData.difficulty ?? DEFAULT_DIFFICULTY

/** How many days along its curve a fact with this stability is when it shows `health`. */
function daysAlong(health: number, stability: number): number {
  return health >= 100 ? 0 : daysUntilRecall(recallFromHealth(health), stability)
}

/**
 * Recall at the moment of an answer: the engine passes the item settled at that
 * moment, so its health is current. A partial item without health (the autopsy
 * sentences) counts as answered when due, at 90%.
 */
function recallAtAnswer(item: Fact): number {
  return Number.isFinite(item.health) ? recallFromHealth(item.health) : RECALL_AT_WEAK
}

export const memoryPolicy: DecayPolicy<FactPayload, FactPolicyData, ReviewEvent> = {
  thresholds: { weak: THRESHOLDS.weak, dead: THRESHOLDS.dead },

  init(payload: FactPayload, _now: number): FactPolicyData {
    const rating = FIRST_RATING[payload.knowledge]
    if (rating === undefined) {
      throw new Error(
        `memoryPolicy.init: unknown knowledge level ${JSON.stringify(payload.knowledge)}; expected "new", "shaky" or "solid"`
      )
    }
    return {
      halfLifeDays: halfLifeOf(w[rating - 1]!),
      difficulty: clamp(initialDifficulty(rating), MIN_DIFFICULTY, MAX_DIFFICULTY),
    }
  },

  healthAt(item: Fact, now: number): number {
    if (item.health <= 0) return 0
    const stability = stabilityOf(item.policyData.halfLifeDays)
    const elapsed = Math.max(0, now - item.lastEventAt) / DAY_MS
    if (elapsed === 0) return item.health
    return healthFromRecall(recallAt(daysAlong(item.health, stability) + elapsed, stability))
  },

  applyEvent(item: Fact, event: ReviewEvent, _now: number) {
    const stability = stabilityOf(item.policyData.halfLifeDays)
    const difficulty = difficultyOf(item)
    const next = nextStability(stability, difficulty, recallAtAnswer(item), event.correct)
    return {
      health: event.correct ? HEALTH_AFTER_RIGHT : HEALTH_AFTER_WRONG,
      policyData: { halfLifeDays: halfLifeOf(next), difficulty: nextDifficulty(difficulty, event.correct) },
    }
  },

  nextDueAt(item: Fact, now: number): number | null {
    if (item.state === "dead") return null
    if (this.healthAt(item, now) < THRESHOLDS.weak) return now
    // Health reaches 60 when recall reaches 90%, which is `stability` days along the curve.
    const stability = stabilityOf(item.policyData.halfLifeDays)
    return item.lastEventAt + (daysUntilRecall(RECALL_AT_WEAK, stability) - daysAlong(item.health, stability)) * DAY_MS
  },

  resurrect(_item: Fact, event: ReviewEvent, _now: number) {
    if (event.correct) return { ok: true }
    return { ok: false, reason: "You got it wrong. The fact stays dead." }
  },
}
