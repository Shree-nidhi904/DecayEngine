# Accessibility audit

An automated audit of all five sites, first run on Dec 2, 2026 and run again on Dec 3, 2026 on the then-current build, after the later Ghosted phone-layout change. The Dec 3 run found two small problems, fixed below. Automated tools find only part of the problems a real user can hit, so this is a floor, not a certificate. The apps also have their own accessibility tests (for example `apps/ghosted/src/App.accessibility.test.tsx`), and every animation respects `prefers-reduced-motion`.

## Tools

- **axe-core 4.14.1**, the rule engine behind Lighthouse's accessibility checks. Rules: WCAG 2.0, 2.1 and 2.2 at levels A and AA, plus axe's best practices.
- **Lighthouse 12**, accessibility and best-practices categories, mobile and desktop.
- Both run in headless Chromium.

## axe: 13 states at 1280×800 and 390×844

Each state was set up the way a user would reach it (load sample data, open the dialog, and so on), then checked. A state marked "dialog" was checked with the dialog open.

| Site | State | Violations |
|---|---|---|
| Start page | first load | 0 |
| Study Dungeon | first run (entrance screen) | 0 |
| Study Dungeon | sample data loaded | 0 |
| Study Dungeon | autopsy (dialog) | 0 |
| Study Dungeon | fight (dialog) | 0 |
| Study Dungeon | settings (dialog) | 0 |
| Ghosted | splash (dialog) | 0 |
| Ghosted | sample street loaded | 1 rule, reviewed below |
| Ghosted | person card (dialog) | 0 |
| Ghosted | settings (dialog) | 0 |
| Ghosted | sync (dialog) | 0 |
| Policy Lab | first load, a hint open | 0 |
| Life Triage | sample data loaded | 0 |

The results were the same at both widths. All 13 states were re-run on Dec 3.

## Lighthouse

| Site | Accessibility (mobile / desktop) | Best practices (mobile / desktop) |
|---|---|---|
| Start page | 100 / 100 | 100 / 100 |
| Study Dungeon | 100 / 100 | 100 / 100 |
| Ghosted | 100 / 100 | 100 / 100 |
| Policy Lab | 100 / 100 | 100 / 100 |
| Life Triage | 100 / 100 | 100 / 100 |

Lighthouse checks the page as it first loads. Both tables are from the Dec 3 re-run, after the two fixes below.

## Fixed during the audit

- **Study Dungeon's entrance screen** (axe `region`, moderate): its title and line sat outside any landmark. The entrance panel is now a named region.
- **Ghosted's notice toast** (axe `region`, moderate; found Dec 3): the short message in the corner (for example "Showing the next 30 days. Nothing is saved.") is a popover that sits outside the page's landmarks. It is now a named region ("Notice"). It is still not a live region, because the app's own live region already announces the words.
- **The start page's icon** (Lighthouse best practices 96, found Dec 3): the page had no icon link, so the browser asked for a missing `/favicon.ico`. It now has a static icon, as Study Dungeon does, and scores 100.
- **Study Dungeon's icon** (Lighthouse best practices): the page had no icon link until its script set one, so the browser asked for a missing `/favicon.ico` first. The page now has a static icon.

## Reviewed, not changed

- **Ghosted's windows** (axe `label-content-name-mismatch`, 12 windows in the sample street). Each window shows a first name and a state word, for example "Sam" and "lit". Its accessible name is "Sam Rivera, lit, freshness 66". The name starts with the visible first name, so a voice-control user can say "click Sam", which is what WCAG 2.5.3 (Label in Name) asks for. axe flags it because it reads the state word as part of the label, so it wants "Sam lit" together in the name. Renaming every window to satisfy the tool would make the name worse for screen-reader users (they would hear the first name twice), so it is left as it is. Still the same on Dec 3.

## Not covered

Screen readers on real devices, keyboard-only use of every flow, and colour use beyond contrast were not part of this automated run.
