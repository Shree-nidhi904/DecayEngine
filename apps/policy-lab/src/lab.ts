// Policy Lab logic: compile a policy written in the browser, check it with the
// engine's checkPolicy, and run it on the real DecayEngine over simulated time.
// Pure and clock-free: every time is passed in. Nothing here touches the engine's code.

import { DecayEngine, InMemoryAdapter, checkPolicy, type DecayPolicy } from "@decay-engine/engine"

export const DAY = 86_400_000
/** Fixed start so a run is reproducible. */
export const T0 = Date.UTC(2026, 0, 1)

export type LabPolicy = DecayPolicy<unknown, unknown, unknown>

export type Sample = { day: number; health: number; state: "alive" | "weak" | "dead" }

/** The lab item's fixed importance and cost (stated on the page, Requirement 15.2). */
export const LAB_IMPORTANCE = 2
export const LAB_COST_MINUTES = 5
/** Longest window, in days, and the last day a tend can be set on. */
export const MAX_LAB_DAYS = 730
/** How many checkPolicy problems the page lists before "…and N more". */
export const MAX_FAILURES_SHOWN = 5

/** A whole number of days shown, from 1 to MAX_LAB_DAYS (anything else is clamped; NaN gives 1). */
export function clampHorizon(days: number): number {
  return Number.isFinite(days) ? Math.min(Math.max(Math.floor(days), 1), MAX_LAB_DAYS) : 1
}

/** A tend day from 0 to MAX_LAB_DAYS, or null for never (an empty or non-number input). */
export function clampTendDay(days: number | null): number | null {
  if (days === null || !Number.isFinite(days)) return null
  return Math.min(Math.max(Math.floor(days), 0), MAX_LAB_DAYS)
}

export type LabResult =
  | { ok: false; error: string }
  | {
      ok: true
      /** The compiled policy's thresholds, for the chart's weak and dead lines. */
      thresholds: { weak: number; dead: number }
      check: { passed: boolean; failures: string[] }
      series: Sample[]
      weakDay: number | null
      deadDay: number | null
      tendError: string | null
    }

/** Turns the editor text (one object literal) into a policy. `DAY` is in scope. */
export function compilePolicy(source: string): { ok: true; policy: LabPolicy } | { ok: false; error: string } {
  try {
    const policy = new Function("DAY", `"use strict"; return (${source}\n);`)(DAY) as LabPolicy
    if (policy === null || typeof policy !== "object") return { ok: false, error: "The text must be one object, like { thresholds: ..., init() {...} }." }
    for (const k of ["init", "healthAt", "applyEvent", "nextDueAt", "resurrect"] as const) {
      if (typeof policy[k] !== "function") return { ok: false, error: `Missing function: ${k}` }
    }
    if (policy.thresholds === null || typeof policy.thresholds !== "object") return { ok: false, error: "Missing thresholds: { weak, dead }" }
    return { ok: true, policy }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  }
}

function parseJson(label: string, text: string): { ok: true; value: unknown } | { ok: false; error: string } {
  try {
    return { ok: true, value: JSON.parse(text) }
  } catch {
    return { ok: false, error: `${label} is not valid JSON.` }
  }
}

/**
 * Runs the policy: checkPolicy, then one item on a real engine. If tendDay is
 * set, the item is tended with `event` on that day. Samples health once a day.
 */
export function runLab(input: {
  source: string
  payload: string
  event: string
  tendDay: number | null
  horizonDays: number
}): LabResult {
  const compiled = compilePolicy(input.source)
  if (!compiled.ok) return compiled
  const payload = parseJson("Payload", input.payload)
  if (!payload.ok) return payload
  const event = parseJson("Event", input.event)
  if (!event.ok) return event

  const horizon = clampHorizon(input.horizonDays)
  try {
    const check = checkPolicy(compiled.policy, [payload.value], [event.value], T0)
    let n = 0
    const engine = new DecayEngine(compiled.policy, new InMemoryAdapter(), () => `item-${++n}`)
    const id = engine.addItem({ payload: payload.value, importance: LAB_IMPORTANCE, costMinutes: LAB_COST_MINUTES }, T0)
    // The engine has accepted the thresholds (its constructor checks them), so they are numbers here.
    const thresholds = { weak: compiled.policy.thresholds.weak, dead: compiled.policy.thresholds.dead }

    let tendError: string | null = null
    const series: Sample[] = []
    let weakDay: number | null = null
    let deadDay: number | null = null
    for (let day = 0; day <= horizon; day++) {
      const now = T0 + day * DAY
      if (input.tendDay !== null && day === input.tendDay) {
        try {
          engine.tend(id, event.value, now)
        } catch (e) {
          tendError = e instanceof Error ? e.message : String(e)
        }
      }
      const item = engine.view(now).find((i) => i.id === id)!
      series.push({ day, health: item.health, state: item.state })
      if (weakDay === null && item.state !== "alive") weakDay = day
      if (deadDay === null && item.state === "dead") deadDay = day
    }
    return { ok: true, thresholds, check, series, weakDay, deadDay, tendError }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  }
}

/**
 * The plain-language form: a few numbers instead of code. It is turned into
 * the same policy text the code box holds, so nothing here is a second engine.
 */
export type SimpleSettings = {
  shape: "line" | "halflife"
  /** Straight line: days until fully gone. Half-life: days until half as healthy. */
  days: number
  weakBelow: number
  deadBelow: number
  /** Health after a tend (1 to 100). A half-life item also doubles its half-life. */
  restoreTo: number
  comeBack: boolean
}

export const SIMPLE_PAYLOAD = '{ "label": "My item" }'
export const SIMPLE_EVENT = '{ "kind": "tend" }'

function whole(n: number, lo: number, hi: number, fallback: number): number {
  return Number.isFinite(n) ? Math.min(Math.max(Math.floor(n), lo), hi) : fallback
}

/** Keeps every number in range, and dead below weak, so the form can never build a broken policy. */
export function clampSimple(s: SimpleSettings): SimpleSettings {
  const weakBelow = whole(s.weakBelow, 2, 99, 40)
  return {
    shape: s.shape === "halflife" ? "halflife" : "line",
    days: whole(s.days, 1, 365, 10),
    weakBelow,
    deadBelow: whole(s.deadBelow, 1, weakBelow - 1, Math.min(10, weakBelow - 1)),
    restoreTo: whole(s.restoreTo, 1, 100, 100),
    comeBack: s.comeBack === true,
  }
}

/** The policy text for the form's numbers: the same shape of object the code box takes. */
export function buildPolicySource(input: SimpleSettings): string {
  const c = clampSimple(input)
  const resurrect = c.comeBack
    ? "resurrect: (item) => ({ ok: true, policyData: item.policyData }),"
    : 'resurrect: () => ({ ok: false, reason: "It cannot come back." }),'
  if (c.shape === "line") {
    return `{
  thresholds: { weak: ${c.weakBelow}, dead: ${c.deadBelow} },
  init: () => ({}),
  // Straight line: gone after ${c.days} days.
  healthAt: (item, now) =>
    Math.max(0, item.health - ((now - item.lastEventAt) / (${c.days} * DAY)) * 100),
  applyEvent: (item) => ({ health: ${c.restoreTo}, policyData: item.policyData }),
  nextDueAt: (item) =>
    item.lastEventAt + ((item.health - ${c.weakBelow}) / 100) * ${c.days} * DAY,
  ${resurrect}
}`
  }
  return `{
  thresholds: { weak: ${c.weakBelow}, dead: ${c.deadBelow} },
  init: () => ({ halfLifeDays: ${c.days} }),
  // Half-life: half as healthy every ${c.days} days; a tend doubles it.
  healthAt: (item, now) =>
    item.health * Math.pow(0.5, (now - item.lastEventAt) / (item.policyData.halfLifeDays * DAY)),
  applyEvent: (item) => ({
    health: ${c.restoreTo},
    policyData: { halfLifeDays: Math.min(180, item.policyData.halfLifeDays * 2) },
  }),
  nextDueAt: (item) =>
    item.lastEventAt + Math.log2(item.health / ${c.weakBelow}) * item.policyData.halfLifeDays * DAY,
  ${resurrect}
}`
}

export const SIMPLE_MILK: SimpleSettings = { shape: "line", days: 10, weakBelow: 40, deadBelow: 10, restoreTo: 60, comeBack: false }
export const SIMPLE_FACT: SimpleSettings = { shape: "halflife", days: 3, weakBelow: 50, deadBelow: 15, restoreTo: 100, comeBack: true }

export type Preset = { name: string; blurb: string; source: string; payload: string; event: string; tendDay: number | null; simple?: SimpleSettings }

export const PRESETS: Preset[] = [
  {
    name: "Milk (straight line)",
    blurb: "Loses health evenly over its shelf life. Freezing resets it. Same shape as Ghosted.",
    source: `{
  thresholds: { weak: 40, dead: 10 },
  init: () => ({}),
  // Keep health inside 0 to 100: checkPolicy rejects anything outside.
  healthAt: (item, now) =>
    Math.max(0, item.health - ((now - item.lastEventAt) / (item.payload.shelfLifeDays * DAY)) * 100),
  applyEvent: (item) => ({ health: 60, policyData: item.policyData }),
  nextDueAt: (item) =>
    item.lastEventAt + ((item.health - 40) / 100) * item.payload.shelfLifeDays * DAY,
  resurrect: () => ({ ok: false, reason: "It has gone off." }),
}`,
    payload: '{ "label": "Milk", "shelfLifeDays": 10 }',
    event: '{ "kind": "freeze" }',
    tendDay: 5,
    simple: SIMPLE_MILK,
  },
  {
    name: "Fact (half-life)",
    blurb: "Halves every half-life. A review restores it and doubles the half-life. Same shape as Study Dungeon.",
    source: `{
  thresholds: { weak: 50, dead: 15 },
  init: () => ({ halfLifeDays: 3 }),
  healthAt: (item, now) =>
    item.health * Math.pow(0.5, (now - item.lastEventAt) / (item.policyData.halfLifeDays * DAY)),
  applyEvent: (item) => ({
    health: 100,
    policyData: { halfLifeDays: Math.min(180, item.policyData.halfLifeDays * 2) },
  }),
  nextDueAt: (item) =>
    item.lastEventAt +
    Math.log2(item.health / 50) * item.policyData.halfLifeDays * DAY,
  resurrect: (item) => ({ ok: true, policyData: item.policyData }),
}`,
    payload: '{ "front": "Capital of Australia?" }',
    event: '{ "correct": true }',
    tendDay: 2,
    simple: SIMPLE_FACT,
  },
  {
    name: "Try a broken one",
    blurb: "A deliberate mistake: health falls, then climbs back by itself. Watch the rules check catch it.",
    source: `{
  thresholds: { weak: 40, dead: 10 },
  init: () => ({}),
  // Falls, then climbs back: health must never rise between events.
  healthAt: (item, now) =>
    item.health * (1 - 0.9 * Math.abs(Math.sin((now - item.lastEventAt) / DAY / 12))),
  applyEvent: (item) => ({ health: 100, policyData: item.policyData }),
  nextDueAt: () => null,
  resurrect: () => ({ ok: true }),
}`,
    payload: '{ "label": "Cursed item" }',
    event: '{ "kind": "poke" }',
    tendDay: null,
  },
]

/**
 * A checkPolicy problem in plain words. A rising-health problem names the
 * days and health levels; anything else is shown as the check wrote it.
 */
export function explainFailure(
  failure: string,
  rise: (from: number, fromDay: number, to: number, toDay: number, afterTend: boolean) => string
): string {
  const m = /^healthAt-never-increases: healthAt rose from ([\d.]+) at startTime \+ (\d+) ms to ([\d.]+) at startTime \+ (\d+) ms/.exec(failure)
  if (m === null) return failure
  return rise(Math.round(Number(m[1])), Math.round(Number(m[2]) / DAY), Math.round(Number(m[3])), Math.round(Number(m[4]) / DAY), / after event\[/.test(failure))
}

/** Which number the form changed. */
export type SimpleField = "days" | "weakBelow" | "deadBelow" | "restoreTo"

/**
 * Applies one form change. A number outside its range is not taken: it is
 * pulled back into range and a notice says why. A cleared box stays empty
 * while typing (the run uses a default until a number is typed).
 */
export function applySimpleChange(
  prev: SimpleSettings,
  patch: Partial<SimpleSettings>
): { settings: SimpleSettings; notice: { field: SimpleField; text: string } | null } {
  const next: SimpleSettings = { ...prev, ...patch }
  const clamped = clampSimple(next)
  const settings: SimpleSettings = { ...next, ...clamped }
  let notice: { field: SimpleField; text: string } | null = null

  for (const key of ["days", "weakBelow", "deadBelow", "restoreTo"] as const) {
    if (key in patch && Number.isNaN(patch[key] as number)) settings[key] = NaN
  }

  const raw = (key: SimpleField) => (key in patch ? (patch[key] as number) : undefined)
  const changed = (key: SimpleField) => {
    const r = raw(key)
    return r !== undefined && Number.isFinite(r) && Math.floor(r) !== clamped[key]
  }

  if (changed("deadBelow")) {
    notice = {
      field: "deadBelow",
      text: Math.floor(raw("deadBelow")!) >= clamped.weakBelow
        ? `The dead level must be lower than the weak level (${clamped.weakBelow}), so it was set to ${clamped.deadBelow}.`
        : `The dead level must be at least 1, so it was set to ${clamped.deadBelow}.`,
    }
  } else if (changed("weakBelow")) {
    notice = { field: "weakBelow", text: `The weak level must be from 2 to 99, so it was set to ${clamped.weakBelow}.` }
  } else if (changed("days")) {
    notice = { field: "days", text: `Days must be from 1 to 365, so it was set to ${clamped.days}.` }
  } else if (changed("restoreTo")) {
    notice = { field: "restoreTo", text: `Health after care must be from 1 to 100, so it was set to ${clamped.restoreTo}.` }
  } else if ("weakBelow" in patch && Number.isFinite(prev.deadBelow) && clamped.deadBelow < Math.floor(prev.deadBelow)) {
    notice = { field: "deadBelow", text: `The dead level was lowered to ${clamped.deadBelow} so it stays below the weak level.` }
  }
  return { settings, notice }
}
