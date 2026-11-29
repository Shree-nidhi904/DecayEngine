// The plain-language form builds a policy from numbers. Every value the form
// can produce must give a policy that compiles, passes checkPolicy and runs.

import { describe, expect, it } from "vitest"
import { PRESETS, SIMPLE_EVENT, SIMPLE_FACT, SIMPLE_MILK, SIMPLE_PAYLOAD, buildPolicySource, clampSimple, runLab, type SimpleSettings } from "./lab"

const run = (s: SimpleSettings, tendDay: number | null = 3) =>
  runLab({ source: buildPolicySource(s), payload: SIMPLE_PAYLOAD, event: SIMPLE_EVENT, tendDay, horizonDays: 60 })

describe("buildPolicySource", () => {
  it("the milk form gives the same curve as the milk preset", () => {
    const m = PRESETS[0]
    const a = runLab({ source: buildPolicySource(SIMPLE_MILK), payload: m.payload, event: m.event, tendDay: 5, horizonDays: 40 })
    const b = runLab({ source: m.source, payload: m.payload, event: m.event, tendDay: 5, horizonDays: 40 })
    if (!a.ok || !b.ok) throw new Error("run failed")
    expect(a.series).toEqual(b.series)
  })

  it("the fact form gives the same curve as the fact preset", () => {
    const f = PRESETS[1]
    const a = runLab({ source: buildPolicySource(SIMPLE_FACT), payload: f.payload, event: f.event, tendDay: 2, horizonDays: 40 })
    const b = runLab({ source: f.source, payload: f.payload, event: f.event, tendDay: 2, horizonDays: 40 })
    if (!a.ok || !b.ok) throw new Error("run failed")
    expect(a.series).toEqual(b.series)
  })

  it("every combination in a grid passes checkPolicy, even out-of-range input", () => {
    for (const shape of ["line", "halflife"] as const)
      for (const days of [-5, 0, 1, 7, 365, 9999, NaN])
        for (const weakBelow of [-1, 2, 40, 99, 500, NaN])
          for (const deadBelow of [0, 1, 10, 98, 200, NaN])
            for (const restoreTo of [0, 1, 60, 100, 300, NaN])
              for (const comeBack of [true, false]) {
                const r = run({ shape, days, weakBelow, deadBelow, restoreTo, comeBack })
                if (!r.ok) throw new Error(r.error)
                expect(r.check.failures).toEqual([])
              }
  })

  it("keeps dead below weak, and a cannot-come-back policy refuses to resurrect", () => {
    const c = clampSimple({ ...SIMPLE_MILK, weakBelow: 20, deadBelow: 80 })
    expect(c.deadBelow).toBeLessThan(c.weakBelow)
    expect(buildPolicySource({ ...SIMPLE_MILK, comeBack: false })).toContain("It cannot come back.")
    expect(buildPolicySource({ ...SIMPLE_MILK, comeBack: true })).not.toContain("It cannot come back.")
  })

  it("a longer time to fade means a later dead day", () => {
    const quick = run({ ...SIMPLE_MILK, days: 5 }, null)
    const slow = run({ ...SIMPLE_MILK, days: 20 }, null)
    if (!quick.ok || !slow.ok) throw new Error("run failed")
    expect(quick.deadDay!).toBeLessThan(slow.deadDay!)
  })
})

import { PRESETS as P2, explainFailure } from "./lab"
import { labText } from "./text"

describe("plain-words failures", () => {
  it("explains a rising-health problem with days and levels", () => {
    const raw = "healthAt-never-increases: healthAt rose from 15.580002090273492 at startTime + 7776000000 ms to 24.303622599348916 at startTime + 31536000000 ms for payload[0] after event[0]"
    expect(explainFailure(raw, labText.riseExplain)).toBe(
      "Health rose by itself, from 16 on day 90 to 24 on day 365 (after a tend). Something that fades should never get better on its own."
    )
  })
  it("shows other problems as the check wrote them", () => {
    expect(explainFailure("something else", labText.riseExplain)).toBe("something else")
  })
  it("the broken example is caught, and every problem is explained in plain words", () => {
    const b = P2[2]
    const r = runLab({ source: b.source, payload: b.payload, event: b.event, tendDay: null, horizonDays: 40 })
    if (!r.ok) throw new Error(r.error)
    expect(r.check.passed).toBe(false)
    for (const f of r.check.failures) expect(explainFailure(f, labText.riseExplain)).toMatch(/^Health rose by itself/)
  })
  it("the what-happened line reads naturally", () => {
    expect(labText.whatHappened(5, 4, 9, 40)).toBe("In this run: you tend it on day 5. It turns weak on day 4 and dies on day 9.")
    expect(labText.whatHappened(null, null, null, 40)).toBe("In this run: you never tend it. It never turns weak in 40 days, and it is still alive at the end.")
  })
})

import { applySimpleChange } from "./lab"

describe("form changes outside the allowed range are not taken", () => {
  it("a dead level at or above the weak level is pulled below it, with a notice", () => {
    const r = applySimpleChange(SIMPLE_MILK, { deadBelow: 80 })
    expect(r.settings.deadBelow).toBe(39)
    expect(r.notice?.field).toBe("deadBelow")
    expect(r.notice?.text).toContain("lower than the weak level (40)")
    expect(applySimpleChange(SIMPLE_MILK, { deadBelow: 40 }).settings.deadBelow).toBe(39)
  })
  it("lowering weak below dead lowers dead and says so", () => {
    const r = applySimpleChange(SIMPLE_MILK, { weakBelow: 5 })
    expect(r.settings.weakBelow).toBe(5)
    expect(r.settings.deadBelow).toBe(4)
    expect(r.notice?.text).toContain("lowered to 4")
  })
  it("other numbers are pulled into range with a notice; a valid change has none", () => {
    expect(applySimpleChange(SIMPLE_MILK, { days: 9999 }).settings.days).toBe(365)
    expect(applySimpleChange(SIMPLE_MILK, { restoreTo: 500 }).settings.restoreTo).toBe(100)
    expect(applySimpleChange(SIMPLE_MILK, { weakBelow: 150 }).settings.weakBelow).toBe(99)
    expect(applySimpleChange(SIMPLE_MILK, { days: 12 }).notice).toBeNull()
  })
  it("a cleared box stays empty while typing and the run still works", () => {
    const r = applySimpleChange(SIMPLE_MILK, { days: NaN })
    expect(Number.isNaN(r.settings.days)).toBe(true)
    expect(run(r.settings).ok).toBe(true)
  })
})
