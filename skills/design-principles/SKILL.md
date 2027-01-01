---
name: design-principles
description: Establish, maintain, and apply a project's durable design principles — the small set of decision rules that resolve trade-offs without asking. Use when starting a project, when a decision keeps recurring, when two reasonable options conflict, or before large refactors and architecture changes.
---

# Design Principles

One of the three foundation skills (with `project-goals` and
`empirical-research`) that Lauren Tan (poteto) argued an autonomous
agent most needs: principles decide, goals measure, evidence checks.
This version is adapted for iopanda's projects, informed by public
implementations of the same idea.

Principles are the project's constitution: a short list of durable
rules that decide trade-offs when no spec covers the case. They are
what let an agent work autonomously without re-asking the same class
of question forever.

A principle is not a value statement ("we care about quality"). A
principle is a decision rule that picks a side:

> When X conflicts with Y, we choose X, because Z.

If a principle never rules anything out, it is decoration — delete it
or sharpen it until it can reject a plausible proposal.

## Where principles live

One canonical file, in order of preference:

1. `PRINCIPLES.md` at the repo root
2. `docs/PRINCIPLES.md`
3. A `## Principles` section in `AGENTS.md` / `CLAUDE.md` if short

In a Trellis-managed repo, keep principles with the project specs
under `.trellis/` and link to them. One file, one source of truth;
skills and docs link to it, never copy it. Copies drift.

## Creating principles

Do not invent principles in a vacuum. Mine them from evidence, then
confirm with the human:

1. **Read the project first.** README, recent commits and PRs,
   issues, docs, the code's actual shape. Note decisions made
   repeatedly — those are principles already, just unwritten.
2. **Interview for trade-offs, not values.** Questions with two
   defensible answers: shipping speed vs edge-case correctness;
   one flexible abstraction vs three concrete copies; the maintainer
   in a year vs the user today; what would make you reject an
   otherwise-working change?
3. **Draft 5–9 principles.** Fewer rarely covers the real
   trade-offs; more and nobody holds them in mind. Each gets a
   stable ID and name (`P1 — Reviewability over cleverness`), the
   rule, the trade-off it resolves, and one concrete example of it
   deciding something. Order in the file is priority order.
4. **Stress-test each one.** Name a plausible proposal it would
   reject. If you cannot, rewrite it.
5. **Get explicit sign-off.** Principles encode the human's
   judgment. Present the draft, let them edit, then write the file.
   Never silently install your own taste as project law.

## Applying principles

When a task involves a trade-off:

1. Load the principles before proposing options, not after.
2. Name the ones that actually bear on the decision — usually 1–3.
   Citing all of them is citing none.
3. For each, state the specific choice it pushes toward and why.
4. If principles conflict, say so, apply the higher-ranked one, and
   flag the tension. Recurring conflicts mean a principle needs
   revising.
5. If no principle covers the case, that is a gap: make the call,
   note it as a candidate principle, surface it at the end.

Check large refactors and architecture changes against the
principles before starting, and say which principle each major
choice follows.

## Maintaining principles

- Principles are durable, not frozen. Revise when the project
  learns something; record what changed and why, keep IDs stable,
  never renumber.
- A principle that keeps being overridden is either wrong or
  unenforced. Bring the evidence and propose the revision; do not
  quietly stop applying it.
- Review the list when the project changes phase (prototype to
  production, solo to team). Trade-offs that were right early are
  often wrong later.

## Anti-patterns

- Value statements that reject nothing ("we value simplicity").
- Principles copied from another project without the interview.
- Twenty principles nobody can recall.
- Citing principles after the decision to rationalize it.
- Treating principles as a substitute for goals or evidence: they
  decide direction, they do not measure success or prove claims.
