// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { MemoryModelToggle } from "./MemoryModelToggle"
import { memoryModelText } from "../wording"

afterEach(cleanup)

describe("MemoryModelToggle", () => {
  it("is a labelled switch with a description, and reports the new value", () => {
    const onChange = vi.fn()
    render(<MemoryModelToggle enabled={false} onChange={onChange} />)
    const sw = screen.getByRole("switch", { name: "Memory model" }) as HTMLInputElement
    expect(sw.checked).toBe(false)
    const help = document.getElementById(sw.getAttribute("aria-describedby")!)
    expect(help?.textContent).toBe(memoryModelText.help)
    fireEvent.click(sw)
    expect(onChange).toHaveBeenCalledWith(true)
  })

  // Extensions spec, Requirements 4.1 and 15.1: the help text is honest about what the model is.
  it("says it is FSRS-6 with its published default numbers, how it was tested, and that the page reloads", () => {
    expect(memoryModelText.honest).toBe(
      "This is FSRS-6, an open-source memory model, with its published default numbers. On 29 million reviews from other learners, it predicted how much people remember far better than the standard rule."
    )
    expect(memoryModelText.help).toContain("Your facts are kept; the page reloads.")
    render(<MemoryModelToggle enabled={false} onChange={() => {}} />)
    expect(screen.getByText(memoryModelText.honest)).toBeTruthy()
  })
  // Feedback list, point 15: both rules in plain words, and the one in use is marked.
  it("shows both rules side by side and marks the one in use", () => {
    const { container, rerender } = render(<MemoryModelToggle enabled={false} onChange={() => {}} />)
    for (const line of [...memoryModelText.standard, ...memoryModelText.memory]) expect(screen.getByText(line)).toBeTruthy()
    const current = () => container.querySelector(".sd-model-col[data-current] .sd-model-title")?.textContent
    expect(current()).toBe(memoryModelText.standardTitle)
    rerender(<MemoryModelToggle enabled onChange={() => {}} />)
    expect(current()).toBe(memoryModelText.memoryTitle)
  })
  // FSRS-6 by hand: 10 days is stability 10 / 1.6927 = 5.908 days; a right answer at 75% recall gives
  // 5.908 x (1 + e^1.8722 x 6 x 5.908^-0.1666 x (e^(0.25 x 0.796) - 1)) = 43.6 days of stability, 73.9 on the
  // health bar; at 99% recall it gives 7.28, 12.3 on the health bar.
  it("shows a worked example computed from the real rule: 20 days standard, 74 when nearly forgotten, 12 straight away", () => {
    render(<MemoryModelToggle enabled={false} onChange={() => {}} />)
    expect(screen.getByText(memoryModelText.exampleStandard(20))).toBeTruthy()
    expect(screen.getByText(memoryModelText.exampleLate(74))).toBeTruthy()
    expect(screen.getByText(memoryModelText.exampleEarly(12))).toBeTruthy()
  })
  it("uses no jargon in the plain-words lines", () => {
    for (const line of [...memoryModelText.standard, ...memoryModelText.memory, memoryModelText.help, memoryModelText.exampleTitle]) {
      expect(line).not.toMatch(/half-life|spacing|difficulty|lapse/i)
    }
  })
  it("makes no claim about research, proof or how memory works", () => {
    const shown = Object.values(memoryModelText).flat().map((t) => (typeof t === "function" ? t(20) : t))
    for (const text of shown) {
      expect(text).not.toMatch(/research|proven|scientific|clinical|optimal|guarantee/i)
    }
  })
})
