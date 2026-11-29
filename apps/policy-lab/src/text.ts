// Policy Lab's words, in one place so tests can check them (extensions spec,
// Requirements 5.12, 7, 8 and 15.2). Plain and short; no claim that
// checkPolicy proves a policy right.

import { LAB_COST_MINUTES, LAB_IMPORTANCE, MAX_FAILURES_SHOWN, MAX_LAB_DAYS } from "./lab"

function weakDay(day: number | null): string {
  return day === null ? "never weak in this window" : `weak on day ${day}`
}

function deadDay(day: number | null): string {
  return day === null ? "still alive at the end" : `dead on day ${day}`
}

export const labText = {
  title: "Policy Lab",
  tagline: "Make something fade, then watch it happen.",
  kidLede:
    "Everything fades if nobody looks after it: milk goes off, you forget a fact, a friend drifts away. Here YOU choose how fast it fades, and the real Decay Engine does the rest. No code. Just pick, tweak and watch.",
  lede:
    "The engine knows nothing about milk, facts or friends. Describe how something fades, and the real engine runs it, unchanged. No code needed.",
  /** What checkPolicy covers, and what it does not (Requirement 5.12). */
  checks:
    "The rules check (checkPolicy in the code) tests the thresholds, init and the health curve (between 0 and 100, the same answer twice, never rising) at nine moments up to 10 years ahead. It does not check nextDueAt or resurrect.",
  /** Shown above the editor and linked to it (Requirement 7). */
  warning:
    "This text runs as JavaScript in this tab, with this page's access, every time you change it. Paste only code you trust. " +
    "Code you paste can make network requests; this page makes none. There is no time limit, so an endless loop freezes the tab.",
  /** The run's fixed settings and ranges (Requirement 15.2). */
  limits:
    `The item has importance ${LAB_IMPORTANCE} and costs ${LAB_COST_MINUTES} minutes. checkPolicy runs with the one payload and event above. ` +
    `Tend on day 0 to ${MAX_LAB_DAYS}; show 1 to ${MAX_LAB_DAYS} days. At most ${MAX_FAILURES_SHOWN} problems are listed.`,
  simpleTitle: "Describe how it fades",
  simpleIntro: "No code needed. Pick how it fades, set a few numbers, and the same engine runs it. The code it builds is under Advanced.",
  shapeLabel: "How does it fade?",
  shapeLine: "In a straight line (like milk)",
  shapeHalf: "By half, again and again (like memory)",
  daysLine: "Days until it is fully gone",
  daysHalf: "Days until it is half as healthy",
  weakBelowLabel: "It gets weak below this health (2 to 99)",
  deadBelowLabel: "It dies below this health (lower than weak)",
  restoreLabel: "Taking care of it brings health back to (1 to 100)",
  comeBackLabel: "It can come back once dead",
  halfNote: "Each tend also doubles the half-life, so it fades more slowly next time.",
  customNote: "You edited the code, so the form above no longer drives it. Change a number to go back to the form.",
  advancedSummary: "Advanced: the code behind it",
  editorLabel: "Policy (JavaScript object; DAY is one day in ms)",
  presetsLabel: "Example policies",
  payloadLabel: "Item payload (JSON)",
  eventLabel: "Event, like a review or a message (JSON)",
  tendLabel: "Take care of it on day",
  horizonLabel: "Watch for this many days",
  steps: [
    { icon: "1", title: "Pick how it fades", text: "Does it melt away evenly, like ice cream? Or lose half again and again, like a memory?" },
    { icon: "2", title: "Set the numbers", text: "How many days? When is it sick? When is it dead? Each box tells you what it does." },
    { icon: "3", title: "Watch it fade", text: "Drag the day slider. See its health bar drop, and take care of it to bring it back." },
  ],
  stepsTitle: "How it works",
  hints: {
    line: "Like an ice cream melting: it loses the same amount every single day.",
    half: "Like remembering a fact: you forget fast at first, then slower. After a set time you have only HALF left, then half of that.",
    daysLine: "How many days until it is completely gone. Milk lasts about 10.",
    daysHalf: "After this many days only half is left. After the same time again, half of that. And so on.",
    weak: "When health drops below this number it starts to look sick (a yellow warning). Try 40.",
    dead: "When health drops below this number it is dead (a red light). It must be a smaller number than the yellow one.",
    restore: "When you take care of it (drink it, review it, call your friend) its health jumps up to this number. 100 means like new.",
    comeBack: "If ticked, a dead one can be brought back to life later. If not ticked, it is gone for good.",
    tend: "The day you take care of it. Try day 5. Leave it empty to never take care of it.",
    horizon: "How many days to watch, from 1 to 730.",
  },
  scrubTitle: "Watch it fade",
  scrubLabel: "Day you are looking at",
  scrubLine: (day: number, health: number, state: string) =>
    `Day ${day}: it is ${health}% healthy. It is ${state}.`,
  infoLabel: (what: string) => `More about: ${what}`,
  whereTitle: "Where is this used?",
  whereText: [
    "The numbers you chose are a decay policy: the rules for how one kind of thing fades. The Decay Engine only needs a policy and it can run anything.",
    "Study Dungeon runs a half-life policy (facts you study). Ghosted runs a straight-line policy (people you keep in touch with). A new app would plug in a policy just like yours.",
    "Developers: open Advanced, copy the code, and follow Adding a policy to make an app of your own.",
  ],
  copyCode: "Copy the policy code",
  copied: "Copied!",
  copyFailed: "Could not copy. Select the code under Advanced instead.",
  stateWords: { alive: "alive and well", weak: "weak and sick", dead: "dead" },
  barLabel: "Health",
  chartTitle: "Health over time",
  yTitle: "health",
  xTitle: "days",
  zoneAlive: "ALIVE",
  zoneWeak: "WEAK",
  zoneDead: "DEAD",
  caredFor: "you took care of it",
  advancedForDevs: "For developers",
  chartHint: "Health is on the side (100 is perfect, 0 is gone). Days go along the bottom. The green, yellow and red shapes show alive, weak and dead.",
  passed: "Rules check: passed. Health only goes down between events.",
  problems: (n: number) => `Rules check: ${n} problem${n === 1 ? "" : "s"} found`,
  brokenExplain: "The check looks up to 10 years ahead, further than the chart below, so a problem can show up here even if the chart looks fine.",
  riseExplain: (from: number, fromDay: number, to: number, toDay: number, afterTend: boolean) =>
    `Health rose by itself, from ${from} on day ${fromDay} to ${to} on day ${toDay}${afterTend ? " (after a tend)" : ""}. Something that fades should never get better on its own.`,
  whatHappened: (tendDay: number | null, weak: number | null, dead: number | null, horizon: number) =>
    `In this run: ${tendDay === null ? "you never tend it" : `you tend it on day ${tendDay}`}. ` +
    `${weak === null ? `It never turns weak in ${horizon} days` : `It turns weak on day ${weak}`}` +
    `${dead === null ? ", and it is still alive at the end." : ` and dies on day ${dead}.`}`,
  more: (n: number) => `…and ${n} more`,
  tendFailed: (message: string) => `Tend failed: ${message}`,
  weakLine: (h: number) => `weak below ${h}`,
  deadLine: (h: number) => `dead below ${h}`,
  states: { alive: "alive", weak: "weak", dead: "dead" },
  weakDay,
  deadDay,
  /** The chart's accessible name: a summary of the curve. */
  chartSummary: (lastDay: number, weak: number | null, dead: number | null): string =>
    `Health of one item from day 0 to day ${lastDay}: ${weakDay(weak)}, ${deadDay(dead)}.`,
} as const
