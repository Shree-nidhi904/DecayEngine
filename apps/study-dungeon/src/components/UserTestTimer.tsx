// The user-test badge (docs/user-test/first-look.md). Rendered by main.tsx
// only when the address has ?firstlook=1. Timing starts when the dungeon is
// in view: at once, or when the door splash has gone. It stops at the first
// real action (a click, a typed value, or an arrow key on a slider) and shows
// the time in a small corner badge. Nothing is saved and nothing is sent.

import { useEffect, useState } from "react"
import { controlName, realActionTarget, resultOf, seconds, type TimerResult } from "../user-test-timer"
import "../styles/user-test.css"

export interface UserTestTimerProps {
  /** The clock, in milliseconds. Defaults to performance.now; tests pass a fake (keep it the same function between renders). */
  now?: () => number
  /** Where to listen. Defaults to document. */
  root?: Document
}

// Module-level so the effects below do not restart on every render.
const performanceNow = () => performance.now()

const SLIDER_KEYS = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End", "PageUp", "PageDown"])

export function UserTestTimer({ now = performanceNow, root = document }: UserTestTimerProps) {
  const [startedAt, setStartedAt] = useState<number | null>(null)
  const [result, setResult] = useState<TimerResult | null>(null)

  // Start when no door splash is in the way.
  useEffect(() => {
    if (root.querySelector(".sd-door") === null) {
      setStartedAt(now())
      return
    }
    const observer = new MutationObserver(() => {
      if (root.querySelector(".sd-door") === null) {
        observer.disconnect()
        setStartedAt(now())
      }
    })
    observer.observe(root.body, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [now, root])

  // Stop at the first real action.
  useEffect(() => {
    if (startedAt === null || result !== null) return
    const stop = (target: EventTarget | null) => {
      const control = realActionTarget(target)
      if (control === null) return
      setResult(resultOf(startedAt, now(), controlName(control)))
    }
    const onClick = (event: Event) => stop(event.target)
    const onInput = (event: Event) => stop(event.target)
    const onKey = (event: KeyboardEvent) => {
      const target = event.target
      const slider =
        target instanceof Element && (target.matches('[role="slider"]') || target.matches('input[type="range"]'))
      if (slider && SLIDER_KEYS.has(event.key)) stop(target)
    }
    root.addEventListener("click", onClick, true)
    root.addEventListener("input", onInput, true)
    root.addEventListener("keydown", onKey, true)
    return () => {
      root.removeEventListener("click", onClick, true)
      root.removeEventListener("input", onInput, true)
      root.removeEventListener("keydown", onKey, true)
    }
  }, [startedAt, result, now, root])

  return (
    <aside className="sd-usertest" aria-label="User test timer" data-passed={result === null ? undefined : String(result.passed)}>
      {result === null ? (
        <span>{startedAt === null ? "User test: waiting for the door" : "User test: timing…"}</span>
      ) : (
        <>
          <span className="sd-usertest-time">{seconds(result.ms)}</span>{" "}
          <span>{result.passed ? "pass" : "over 5 s"}</span>
          <span className="sd-usertest-control">First: “{result.control}”</span>
          <button
            type="button"
            className="sd-usertest-again"
            onClick={() => {
              setResult(null)
              setStartedAt(now())
            }}
          >
            Time again
          </button>
        </>
      )}
    </aside>
  )
}
