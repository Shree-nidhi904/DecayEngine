// @vitest-environment jsdom
// The user-test timer (docs/user-test/first-look.md): off unless ?firstlook=1,
// starts once the door splash is gone, stops at the first real action, and
// ignores the door and its own badge. A fake clock; never the real one.

import { afterEach, describe, expect, it } from "vitest"
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { UserTestTimer } from "./UserTestTimer"
import { PASS_MS, controlName, realActionTarget, resultOf, seconds, timerOn } from "../user-test-timer"

afterEach(cleanup)

function clock(start: number) {
  const c = { t: start, now: () => c.t }
  return c
}

describe("user-test-timer helpers", () => {
  it("is on only with ?firstlook=1", () => {
    expect(timerOn("")).toBe(false)
    expect(timerOn("?firstlook=0")).toBe(false)
    expect(timerOn("?firstlook=1")).toBe(true)
    expect(timerOn("?tend=f1&firstlook=1")).toBe(true)
  })

  it("passes under 5 seconds, not at 5", () => {
    expect(PASS_MS).toBe(5000)
    expect(resultOf(1000, 5999, "x").passed).toBe(true)
    expect(resultOf(1000, 6000, "x").passed).toBe(false)
    expect(seconds(3449)).toBe("3.4 s")
  })

  it("counts controls but not plain text, the door, or the badge", () => {
    document.body.innerHTML = `
      <p id="text">Words</p>
      <button id="go"><span id="inner">Fight</span></button>
      <div class="sd-door"><button id="door">Enter</button></div>
      <aside class="sd-usertest"><button id="again">Time again</button></aside>`
    const el = (id: string) => document.getElementById(id)
    expect(realActionTarget(el("text"))).toBeNull()
    expect(realActionTarget(el("inner"))).toBe(el("go"))
    expect(realActionTarget(el("door"))).toBeNull()
    expect(realActionTarget(el("again"))).toBeNull()
    expect(controlName(el("go")!)).toBe("Fight")
    document.body.innerHTML = ""
  })

  it("names a control by its label first and shortens long names", () => {
    const b = document.createElement("button")
    b.setAttribute("aria-label", "Look ahead in time")
    b.textContent = "ignored"
    expect(controlName(b)).toBe("Look ahead in time")
    const long = document.createElement("button")
    long.textContent = "x".repeat(60)
    expect(controlName(long)).toHaveLength(40)
  })
})

describe("UserTestTimer", () => {
  it("times from mount to the first click on a control, and ignores clicks on plain text", () => {
    const c = clock(1000)
    render(
      <>
        <p>Some words</p>
        <button type="button">Load sample data</button>
        <UserTestTimer now={c.now} />
      </>,
    )
    expect(screen.getByText("User test: timing…")).toBeTruthy()
    c.t = 2000
    fireEvent.click(screen.getByText("Some words"))
    expect(screen.getByText("User test: timing…")).toBeTruthy()
    c.t = 4400
    fireEvent.click(screen.getByRole("button", { name: "Load sample data" }))
    expect(screen.getByText("3.4 s")).toBeTruthy()
    expect(screen.getByText("pass")).toBeTruthy()
    expect(screen.getByText("First: “Load sample data”")).toBeTruthy()
  })

  it("keeps the first result and marks a slow one as over 5 s", () => {
    const c = clock(0)
    render(
      <>
        <button type="button">A</button>
        <button type="button">B</button>
        <UserTestTimer now={c.now} />
      </>,
    )
    c.t = 7000
    fireEvent.click(screen.getByRole("button", { name: "A" }))
    c.t = 8000
    fireEvent.click(screen.getByRole("button", { name: "B" }))
    expect(screen.getByText("7.0 s")).toBeTruthy()
    expect(screen.getByText("over 5 s")).toBeTruthy()
    expect(document.querySelector(".sd-usertest")!.getAttribute("data-passed")).toBe("false")
  })

  it("counts an arrow key on a slider", () => {
    const c = clock(0)
    render(
      <>
        <div role="slider" tabIndex={0} aria-label="Time machine" aria-valuenow={0} />
        <UserTestTimer now={c.now} />
      </>,
    )
    c.t = 2500
    fireEvent.keyDown(screen.getByRole("slider"), { key: "ArrowRight" })
    expect(screen.getByText("2.5 s")).toBeTruthy()
    expect(screen.getByText("First: “Time machine”")).toBeTruthy()
  })

  it("waits for the door splash to go, and ignores the door's own button", async () => {
    const c = clock(0)
    const door = document.createElement("div")
    door.className = "sd-door"
    door.innerHTML = '<button type="button">Enter</button>'
    document.body.appendChild(door)
    render(
      <>
        <button type="button">Fight</button>
        <UserTestTimer now={c.now} />
      </>,
    )
    expect(screen.getByText("User test: waiting for the door")).toBeTruthy()
    c.t = 1500
    fireEvent.click(screen.getByRole("button", { name: "Enter" }))
    c.t = 3000
    await act(async () => {
      door.remove()
    })
    expect(screen.getByText("User test: timing…")).toBeTruthy()
    c.t = 4200
    fireEvent.click(screen.getByRole("button", { name: "Fight" }))
    expect(screen.getByText("1.2 s")).toBeTruthy()
  })

  it("Time again starts a new timing without counting its own click", () => {
    const c = clock(0)
    render(
      <>
        <button type="button">Go</button>
        <UserTestTimer now={c.now} />
      </>,
    )
    c.t = 1000
    fireEvent.click(screen.getByRole("button", { name: "Go" }))
    c.t = 10_000
    fireEvent.click(screen.getByRole("button", { name: "Time again" }))
    expect(screen.getByText("User test: timing…")).toBeTruthy()
    c.t = 12_000
    fireEvent.click(screen.getByRole("button", { name: "Go" }))
    expect(screen.getByText("2.0 s")).toBeTruthy()
  })
})
