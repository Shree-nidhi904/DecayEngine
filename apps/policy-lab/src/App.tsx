import { useMemo, useState } from "react"
import {
  PRESETS, SIMPLE_EVENT, SIMPLE_MILK, SIMPLE_PAYLOAD, applySimpleChange, buildPolicySource, clampHorizon, clampTendDay, explainFailure, runLab,
  type Sample, type SimpleField, type SimpleSettings, MAX_FAILURES_SHOWN, MAX_LAB_DAYS,
} from "./lab"
import { labText } from "./text"

const COLOR = { alive: "#7ee787", weak: "#ffd479", dead: "#ff6b6b" } as const

type State = keyof typeof COLOR

/** The state's shape (circle, triangle, cross), so state is never shown by colour alone. */
function Shape({ state, x, y, size = 6 }: { state: State; x: number; y: number; size?: number }) {
  const s = size
  if (state === "alive") return <circle cx={x} cy={y} r={s} fill="none" stroke={COLOR.alive} strokeWidth={2} />
  if (state === "weak") {
    return (
      <path d={`M ${x} ${y - s} L ${x + s} ${y + s} L ${x - s} ${y + s} Z`} fill="none" stroke={COLOR.weak} strokeWidth={2} />
    )
  }
  return (
    <path d={`M ${x - s} ${y - s} L ${x + s} ${y + s} M ${x + s} ${y - s} L ${x - s} ${y + s}`} stroke={COLOR.dead} strokeWidth={2} />
  )
}

function LegendItem({ state }: { state: State }) {
  return (
    <span className="legend-item">
      <svg viewBox="0 0 16 16" width={14} height={14} aria-hidden="true" focusable="false">
        <Shape state={state} x={8} y={8} size={5} />
      </svg>{" "}
      <span style={{ color: COLOR[state] }}>{labText.states[state]}</span>
    </span>
  )
}

/** A tick step that gives about ten or fewer labels along the days axis. */
function dayStep(last: number): number {
  for (const s of [1, 2, 5, 10, 20, 30, 50, 100, 200]) if (last / s <= 10) return s
  return 365
}

export function Chart({
  series,
  tendDay,
  thresholds,
  weakDay,
  deadDay,
  scrubDay,
}: {
  series: Sample[]
  tendDay: number | null
  thresholds: { weak: number; dead: number }
  weakDay: number | null
  deadDay: number | null
  scrubDay?: number
}) {
  const W = 720
  const H = 330
  const L = 48
  const R = 16
  const T = 30
  const B = 44
  const last = Math.max(series.length - 1, 1)
  const x = (d: number) => L + (d / last) * (W - L - R)
  const y = (h: number) => T + (1 - h / 100) * (H - T - B)
  const at = (day: number | null) => (day === null ? undefined : series.find((s) => s.day === day))
  const weakPoint = at(weakDay)
  const deadPoint = at(deadDay)
  const step = dayStep(last)
  const ticks: number[] = []
  for (let d = 0; d <= last; d += step) ticks.push(d)
  const scrub = scrubDay === undefined ? undefined : series.find((s) => s.day === scrubDay)
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={labText.chartSummary(series.length - 1, weakDay, deadDay)}
      className="chart"
    >
      {/* Three coloured zones, so you can see where "alive", "weak" and "dead" begin. */}
      <rect x={L} y={y(100)} width={W - L - R} height={y(thresholds.weak) - y(100)} fill={COLOR.alive} opacity={0.1} />
      <rect x={L} y={y(thresholds.weak)} width={W - L - R} height={y(thresholds.dead) - y(thresholds.weak)} fill={COLOR.weak} opacity={0.1} />
      <rect x={L} y={y(thresholds.dead)} width={W - L - R} height={y(0) - y(thresholds.dead)} fill={COLOR.dead} opacity={0.1} />
      <text x={L + 8} y={y(100) + 16} className="zone" fill={COLOR.alive}>{labText.zoneAlive}</text>
      <text x={L + 8} y={y(thresholds.weak) + 15} className="zone" fill={COLOR.weak}>{labText.zoneWeak}</text>
      <text x={L + 8} y={y(thresholds.dead) + 15} className="zone" fill={COLOR.dead}>{labText.zoneDead}</text>

      {[0, 25, 50, 75, 100].map((h) => (
        <g key={h}>
          <line x1={L} x2={W - R} y1={y(h)} y2={y(h)} className="grid" />
          <text x={L - 8} y={y(h) + 4} textAnchor="end" className="axis">{h}</text>
        </g>
      ))}
      {ticks.map((d) => (
        <g key={d}>
          <line x1={x(d)} x2={x(d)} y1={y(0)} y2={y(0) + 5} className="grid" />
          <text x={x(d)} y={y(0) + 18} textAnchor="middle" className="axis">{d}</text>
        </g>
      ))}
      <text x={L} y={16} textAnchor="start" className="axis">{labText.yTitle}</text>
      <text x={(L + W - R) / 2} y={H - 6} textAnchor="middle" className="axis">{labText.xTitle}</text>

      <g className="threshold" data-threshold="weak">
        <line x1={L} x2={W - R} y1={y(thresholds.weak)} y2={y(thresholds.weak)} stroke={COLOR.weak} />
        <text x={W - R - 2} y={y(thresholds.weak) - 4} textAnchor="end" className="axis">{labText.weakLine(thresholds.weak)}</text>
      </g>
      <g className="threshold" data-threshold="dead">
        <line x1={L} x2={W - R} y1={y(thresholds.dead)} y2={y(thresholds.dead)} stroke={COLOR.dead} />
        <text x={W - R - 2} y={y(thresholds.dead) - 4} textAnchor="end" className="axis">{labText.deadLine(thresholds.dead)}</text>
      </g>

      {series.slice(1).map((s, i) => (
        <line key={s.day} x1={x(i)} y1={y(series[i].health)} x2={x(s.day)} y2={y(s.health)} stroke={COLOR[s.state]} strokeWidth={3.5} strokeLinecap="round" />
      ))}
      {series.length > 0 && <Shape state={series[0].state} x={x(0)} y={y(series[0].health)} />}
      {weakPoint !== undefined && weakPoint.state === "weak" && (
        <>
          <Shape state="weak" x={x(weakPoint.day)} y={y(weakPoint.health)} />
          <text x={x(weakPoint.day) + 10} y={y(weakPoint.health) - 10} className="callout" fill={COLOR.weak}>{`weak on day ${weakPoint.day}`}</text>
        </>
      )}
      {deadPoint !== undefined && (
        <>
          <Shape state="dead" x={x(deadPoint.day)} y={y(deadPoint.health)} />
          <text x={x(deadPoint.day) + 10} y={y(deadPoint.health) - 10} className="callout" fill={COLOR.dead}>{`dead on day ${deadPoint.day}`}</text>
        </>
      )}
      {tendDay !== null && tendDay <= last && (
        <g>
          <line x1={x(tendDay)} x2={x(tendDay)} y1={T} y2={y(0)} className="tend" />
          <text x={x(tendDay) + 4} y={T + 12} className="callout" fill="#ffd479">{labText.caredFor}</text>
        </g>
      )}
      {scrub !== undefined && (
        <g>
          <line x1={x(scrub.day)} x2={x(scrub.day)} y1={T} y2={y(0)} className="scrub" />
          <circle cx={x(scrub.day)} cy={y(scrub.health)} r={6} fill="#ffffff" stroke="#100e1a" strokeWidth={2} />
        </g>
      )}
    </svg>
  )
}

/** A label with an "i" button: the explanation opens under it, so the form stays short. */
function Field({ id, label, hint, notice, children }: { id: string; label: string; hint: string; notice?: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="field">
      <div className="label-row">
        <label htmlFor={id}>{label}</label>
        <button type="button" className="info" aria-label={labText.infoLabel(label)} aria-expanded={open} aria-controls={`${id}-hint`} onClick={() => setOpen(!open)}>
          <span className="i-dot" aria-hidden="true">i</span>
        </button>
      </div>
      {children}
      {open && <p className="hint" id={`${id}-hint`}>{hint}</p>}
      {notice && <p className="notice" role="status">{notice}</p>}
    </div>
  )
}

export function App() {
  const [presetIndex, setPresetIndex] = useState(0)
  const [source, setSource] = useState(PRESETS[0].source)
  const [payload, setPayload] = useState(PRESETS[0].payload)
  const [event, setEvent] = useState(PRESETS[0].event)
  const [tend, setTend] = useState<number | null>(PRESETS[0].tendDay)
  const [horizon, setHorizon] = useState(40)
  const [simple, setSimple] = useState<SimpleSettings>(SIMPLE_MILK)
  const [custom, setCustom] = useState(false)
  const [notice, setNotice] = useState<{ field: SimpleField; text: string } | null>(null)
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle")
  const [scrubInput, setScrubInput] = useState(0)

  const result = useMemo(
    () => runLab({ source, payload, event, tendDay: tend, horizonDays: horizon }),
    [source, payload, event, tend, horizon]
  )

  function choose(i: number) {
    const p = PRESETS[i]
    setPresetIndex(i)
    setSource(p.source)
    setPayload(p.payload)
    setEvent(p.event)
    setTend(p.tendDay)
    if (p.simple) setSimple(p.simple)
    setCustom(p.simple === undefined)
    setNotice(null)
    setScrubInput(0)
  }

  /** A form change: rebuild the policy text from the numbers, so the form drives the engine. */
  function change(patch: Partial<SimpleSettings>) {
    const applied = applySimpleChange(simple, patch)
    const next = applied.settings
    setNotice(applied.notice)
    setSimple(next)
    setSource(buildPolicySource(next))
    setPayload(SIMPLE_PAYLOAD)
    setEvent(SIMPLE_EVENT)
    setCustom(false)
  }
  const num = (v: number) => (Number.isFinite(v) ? v : "")

  const shown = result.ok ? result.series : []
  const scrubDay = Math.min(Math.max(Math.floor(scrubInput), 0), Math.max(shown.length - 1, 0))
  const scrubSample = shown[scrubDay]

  return (
    <main>
      <header className="hero">
        <h1>
          <span aria-hidden="true">🧪 </span>
          {labText.title}
        </h1>
        <p className="tagline">{labText.tagline}</p>
        <p className="lede">{labText.kidLede}</p>
      </header>

      <section className="how" aria-label={labText.stepsTitle}>
        {labText.steps.map((s) => (
          <div className="card step" key={s.icon}>
            <span className="num" aria-hidden="true">{s.icon}</span>
            <h2>{s.title}</h2>
            <p>{s.text}</p>
          </div>
        ))}
      </section>

      <div className="presets" role="group" aria-label={labText.presetsLabel}>
        {PRESETS.map((p, i) => (
          <button key={p.name} type="button" aria-pressed={i === presetIndex} onClick={() => choose(i)}>
            {p.name}
          </button>
        ))}
      </div>
      <p className="blurb">{PRESETS[presetIndex].blurb}</p>

      <div className="cols">
        <section>
          <div className="simple card">
            <h2>{labText.simpleTitle}</h2>
            <p className="hint">{labText.simpleIntro}</p>

            <Field id="shape" label={labText.shapeLabel} hint={simple.shape === "line" ? labText.hints.line : labText.hints.half}>
              <select id="shape" value={simple.shape} onChange={(e) => change({ shape: e.target.value === "halflife" ? "halflife" : "line" })}>
                <option value="line">{labText.shapeLine}</option>
                <option value="halflife">{labText.shapeHalf}</option>
              </select>
            </Field>

            <Field id="sd" label={simple.shape === "line" ? labText.daysLine : labText.daysHalf} hint={simple.shape === "line" ? labText.hints.daysLine : labText.hints.daysHalf} notice={notice?.field === "days" ? notice.text : undefined}>
              <input id="sd" type="number" min={1} max={365} value={num(simple.days)} onChange={(e) => change({ days: e.target.value === "" ? NaN : Number(e.target.value) })} />
            </Field>

            <Field id="sw" label={labText.weakBelowLabel} hint={labText.hints.weak} notice={notice?.field === "weakBelow" ? notice.text : undefined}>
              <input id="sw" type="number" min={2} max={99} value={num(simple.weakBelow)} onChange={(e) => change({ weakBelow: e.target.value === "" ? NaN : Number(e.target.value) })} />
            </Field>

            <Field id="sx" label={labText.deadBelowLabel} hint={labText.hints.dead} notice={notice?.field === "deadBelow" ? notice.text : undefined}>
              <input id="sx" type="number" min={1} max={Math.max(1, (Number.isFinite(simple.weakBelow) ? Math.floor(simple.weakBelow) : 40) - 1)} value={num(simple.deadBelow)} onChange={(e) => change({ deadBelow: e.target.value === "" ? NaN : Number(e.target.value) })} />
            </Field>

            <Field id="sr" label={labText.restoreLabel} hint={labText.hints.restore + (simple.shape === "halflife" ? " " + labText.halfNote : "")} notice={notice?.field === "restoreTo" ? notice.text : undefined}>
              <input id="sr" type="number" min={1} max={100} value={num(simple.restoreTo)} onChange={(e) => change({ restoreTo: e.target.value === "" ? NaN : Number(e.target.value) })} />
            </Field>

            <Field id="sc" label={labText.comeBackLabel} hint={labText.hints.comeBack}>
              <input id="sc" type="checkbox" checked={simple.comeBack} onChange={(e) => change({ comeBack: e.target.checked })} />
            </Field>
            {custom && <p className="hint" role="status">{labText.customNote}</p>}
          </div>

          <div className="card controls-card">
            <Field id="td" label={labText.tendLabel} hint={labText.hints.tend}>
              <input id="td" type="number" min={0} max={MAX_LAB_DAYS} value={tend ?? ""} placeholder="never" aria-describedby="lab-limits"
                onChange={(e) => setTend(e.target.value === "" ? null : clampTendDay(Number(e.target.value)))} />
            </Field>
            <Field id="hz" label={labText.horizonLabel} hint={labText.hints.horizon}>
              <input id="hz" type="number" min={1} max={MAX_LAB_DAYS} value={horizon} aria-describedby="lab-limits"
                onChange={(e) => setHorizon(clampHorizon(Number(e.target.value)))} />
            </Field>
          </div>

          <details className="advanced">
            <summary>{labText.advancedSummary}</summary>
            <p className="hint">{labText.checks}</p>
            <p id="lab-warning" className="warn">{labText.warning}</p>
            <label htmlFor="src">{labText.editorLabel}</label>
            <textarea
              id="src"
              spellCheck={false}
              aria-describedby="lab-warning"
              value={source}
              onChange={(e) => { setSource(e.target.value); setCustom(true) }}
              rows={18}
            />
            <label htmlFor="pl">{labText.payloadLabel}</label>
            <input id="pl" value={payload} onChange={(e) => setPayload(e.target.value)} />
            <label htmlFor="ev">{labText.eventLabel}</label>
            <input id="ev" value={event} onChange={(e) => setEvent(e.target.value)} />
          </details>
          <p id="lab-limits" className="legend">{labText.limits}</p>
        </section>

        <section aria-live="polite" className="right">
          {!result.ok ? (
            <p className="error" role="alert">{result.error}</p>
          ) : (
            <>
              <div className="card scrub-card">
                <h2>{labText.scrubTitle}</h2>
                <div className="creature">
                  <span className={`big-emoji ${scrubSample?.state ?? "alive"}`} aria-hidden="true">{simple.shape === "halflife" ? "🧠" : "🥛"}</span>
                  <div className="creature-info">
                    <p className="scrub-line">
                      {scrubSample
                        ? labText.scrubLine(scrubSample.day, Math.round(scrubSample.health), labText.stateWords[scrubSample.state])
                        : ""}
                    </p>
                    <div className="bar" role="progressbar" aria-label={labText.barLabel} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(scrubSample?.health ?? 0)}>
                      <span className={scrubSample?.state ?? "alive"} style={{ width: `${Math.max(0, Math.min(100, scrubSample?.health ?? 0))}%` }} />
                    </div>
                  </div>
                </div>
                <label htmlFor="scrub">{labText.scrubLabel}: {scrubDay}</label>
                <input id="scrub" type="range" min={0} max={Math.max(shown.length - 1, 0)} value={scrubDay} onChange={(e) => setScrubInput(Number(e.target.value))} />
              </div>

              <div className="card">
                <h2>{labText.chartTitle}</h2>
                <Chart
                  series={result.series}
                  tendDay={tend}
                  thresholds={result.thresholds}
                  weakDay={result.weakDay}
                  deadDay={result.deadDay}
                  scrubDay={scrubDay}
                />
                <p className="legend">{labText.chartHint}</p>
                <p className="legend">
                  <LegendItem state="alive" /> · <LegendItem state="weak" /> · <LegendItem state="dead" />
                </p>
                <p className="what" role="status">{labText.whatHappened(tend, result.weakDay, result.deadDay, clampHorizon(horizon))}</p>
                {result.tendError && <p className="error">{labText.tendFailed(result.tendError)}</p>}
              </div>

              <div className="card">
                <p className={result.check.passed ? "verdict pass" : "verdict fail"}>
                  {result.check.passed ? labText.passed : labText.problems(result.check.failures.length)}
                </p>
                {!result.check.passed && horizon < 3650 && <p className="hint">{labText.brokenExplain}</p>}
                {!result.check.passed && (
                  <ul className="failures">
                    {result.check.failures.slice(0, MAX_FAILURES_SHOWN).map((f) => <li key={f}>{explainFailure(f, labText.riseExplain)}</li>)}
                    {result.check.failures.length > MAX_FAILURES_SHOWN && (
                      <li>{labText.more(result.check.failures.length - MAX_FAILURES_SHOWN)}</li>
                    )}
                  </ul>
                )}
              </div>

              <div className="card where">
                <h2>{labText.whereTitle}</h2>
                {labText.whereText.map((p) => <p key={p} className="hint">{p}</p>)}
                <button type="button" onClick={() => {
                  navigator.clipboard.writeText(source).then(() => setCopyState("copied"), () => setCopyState("failed"))
                }}>{labText.copyCode}</button>
                <p className="hint" role="status">{copyState === "copied" ? labText.copied : copyState === "failed" ? labText.copyFailed : ""}</p>
              </div>
            </>
          )}
        </section>
      </div>

      <footer>
        <a href="https://github.com/Shree-nidhi904/DecayEngine/blob/main/docs/ADDING_A_POLICY.md">Adding a policy</a> ·{" "}
        <a href="https://decay-engine-study-dungeon.pages.dev">Study Dungeon</a> ·{" "}
        <a href="https://decay-engine-ghosted.pages.dev">Ghosted</a> ·{" "}
        <a href="https://decay-engine-life-triage.pages.dev">Life Triage</a>
      </footer>
    </main>
  )
}
