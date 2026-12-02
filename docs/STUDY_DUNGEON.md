# Study Dungeon: details

Moved here from the README to keep it short. See the README for the policy table.

## Two decay policies, one switch

The default policy halves health every half-life since the last review. Settings also has a **Memory model** switch, a second policy (`apps/study-dungeon/src/policy-memory.ts`): **FSRS-6**, the open-source memory model, with its published default parameters.

- A right answer helps more the later it comes, when more had been forgotten.
- Every fact learns its own difficulty from your answers, so hard facts grow more slowly.
- Health shows predicted recall on a review-target scale: 90% recall is health 60 (weak) and 70% is health 10 (dead).

It replaced a hand-picked model after a held-out test on 165,020 learners' reviews, where both earlier rules did worse than guessing the average: see [MEMORY_RESEARCH.md](MEMORY_RESEARCH.md). Both policies keep the same saved data, so switching never loses a fact. The original memory model's spec is in `.kiro/specs/extensions/`.

## Bring your own facts

Import takes pasted lines or a file:

- `question | answer`
- tab-separated rows
- CSV (quoted cells may run over several lines, and a `Front,Back` header row is skipped)
- Anki text exports (their HTML is turned into plain text)

## The three lists

- **The Crypt**: healthy facts, asleep.
- **The Dungeon**: weak facts, weakest first.
- **The Graveyard**: forgotten for too long. Challenge a grave to bring it back.
