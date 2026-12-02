// The user-test timer (docs/user-test/first-look.md). Off unless the address
// has ?firstlook=1. It measures how long a new person takes to do their first
// real thing on the page. Nothing here saves data or makes a network call.
//
// Pure helpers only; the component is components/UserTestTimer.tsx.

/** The pass mark: the first real action within this many milliseconds. */
export const PASS_MS = 5_000

/** True when the address asks for the timer (?firstlook=1). */
export function timerOn(search: string): boolean {
  return new URLSearchParams(search).get("firstlook") === "1"
}

/** Anything a person can act on: buttons, links, form fields, sliders. */
const ACTIONABLE =
  'button, a[href], input, select, textarea, summary, [role="button"], [role="slider"], [role="tab"], [role="menuitem"], [role="checkbox"], [role="switch"]'

/**
 * The control a click or key landed on, when it counts as a real action:
 * a control that is not part of the door splash (getting in is not the
 * task) and not the timer's own badge. Otherwise null.
 */
export function realActionTarget(target: EventTarget | null): Element | null {
  if (!(target instanceof Element)) return null
  const control = target.closest(ACTIONABLE)
  if (control === null) return null
  if (control.closest(".sd-door, .sd-usertest") !== null) return null
  return control
}

/** A short name for the control: its accessible label or its text, at most 40 characters. */
export function controlName(control: Element): string {
  const label =
    control.getAttribute("aria-label") ??
    control.getAttribute("title") ??
    (control.textContent ?? "").replace(/\s+/g, " ").trim()
  const name = label === "" ? control.tagName.toLowerCase() : label
  return name.length > 40 ? `${name.slice(0, 39)}…` : name
}

export type TimerResult = { ms: number; control: string; passed: boolean }

/** The result of one test, from when timing started to the first real action. */
export function resultOf(startedAt: number, actedAt: number, control: string): TimerResult {
  const ms = Math.max(0, actedAt - startedAt)
  return { ms, control, passed: ms < PASS_MS }
}

/** "3.4 s", one decimal. */
export function seconds(ms: number): string {
  return `${(ms / 1000).toFixed(1)} s`
}
