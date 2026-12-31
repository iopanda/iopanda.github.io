# ADR template and guidance

Reference for the `architecture` skill. An Architecture Decision
Record captures one significant, hard-to-reverse decision: the
context, the choice, what was rejected, and what it costs. Short
enough to write in ten minutes, complete enough that a future
reviewer does not re-litigate it from scratch.

## When to write one

Write an ADR when the decision is expensive to reverse, affects
multiple components or teams, or will look surprising later:
datastore choice, communication style, consistency model, build vs
buy, framework adoption, security boundary, deployment topology.

Skip it for ephemeral or self-evident choices. An ADR for everything
is an ADR for nothing.

Also offer one when a rejected option keeps being re-suggested: the
record exists so future reviews stop re-proposing it without new
evidence.

## Template

```markdown
# ADR-0001: <decision in one line, verb-first>

## Status
Proposed | Accepted | Superseded by ADR-XXXX (date)

## Context
The forces at play: requirements, constraints, NFRs with numbers,
what happens if we do nothing. Facts, not advocacy.

## Decision
What we will do, stated plainly. Scope: where it applies and where
it does not.

## Alternatives considered
- **<Option A>** — why it was attractive; why it lost.
- **<Option B>** — why it was attractive; why it lost.
- **Do nothing** — what staying costs.

## Consequences
- Positive: what this buys.
- Negative: what this costs, including operational burden.
- Neutral: what changes without being better or worse.

## Trade-off accepted
The one sentence: we prioritise X over Y because Z.

## Revisit triggers
Observable conditions that would reopen this decision
(for example: write volume passes N/s; team grows past M;
vendor pricing changes by P%).
```

## Rules

- One decision per ADR. Number sequentially; never renumber.
- ADRs are immutable once accepted. To change a decision, write a
  new ADR that supersedes the old one and link both ways.
- Store them with the code (for example `docs/adr/`), so they are
  reviewed and versioned like everything else. In a Trellis-managed
  repo, keep them where the project's specs point.
- State alternatives honestly. An ADR whose alternatives are strawmen
  convinces no one and teaches nothing.
- Numbers beat adjectives: "p99 budget 200ms at 5k rps" over "needs
  to be fast".
- If a new design contradicts an accepted ADR, surface the conflict
  explicitly — "contradicts ADR-0007, worth reopening because…" —
  instead of silently drifting.
