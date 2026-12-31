---
name: empirical-research
description: Check a new idea, feature, or change against evidence before building it — restate it as a falsifiable claim, desk-check it against principles and goals, run the cheapest falsifying test, and record the verdict. Use before committing to a direction, changing default behavior, or when someone asks "is this worth doing?"
---

# Empirical Research

One of the three foundation skills (with `design-principles` and
`project-goals`) that Lauren Tan (poteto) argued an autonomous agent
most needs: principles decide, goals measure, evidence checks. This
version is adapted for iopanda's projects, informed by public
implementations of the same idea.

In plain words: acceptance testing for ideas. Before building, find
out whether the idea deserves building — with the cheapest check
that could prove it wrong.

## Inputs

- The proposal, in the proposer's words.
- The project's principles (`PRINCIPLES.md`) and goals (`GOALS.md`),
  if they exist. If they do not, note that; the desk checks below
  get weaker, and creating them may be the real first task.
- Access to whatever evidence exists: analytics, logs, issues,
  support tickets, prior experiments, the code itself.

## Procedure

1. **Restate the ask as a falsifiable claim.** Not "add smart
   recommendations" but "showing recommendations on the home screen
   will raise click-through from 4% to 6% without raising bounce".
   Name the metric, the expected movement, and what result would
   refute it. If no refuting result exists, it is not yet a claim —
   sharpen it before spending anything.
2. **Desk-check against principles (minutes).** Does the proposal
   violate a design principle? Which one, and is this the case that
   should bend the principle or kill the proposal? Most bad ideas
   die here, cheaply.
3. **Desk-check against goals (minutes).** Which goal does it move,
   by how much, at what cost to the guardrails? An idea serving no
   goal, or trading a guardrail for a vanity metric, stops here.
4. **Design the cheapest falsifying check.** In rising cost order:
   existing data (logs, analytics, past experiments); a query or
   script over real data; a prototype or spike; a small experiment
   or feature-flagged rollout; a full build. Pick the cheapest one
   whose failure would actually change the decision. State in
   advance what outcome means proceed, revise, or drop.
5. **Run it and record evidence.** Numbers with sources and dates,
   not impressions. Note sample sizes and confounders honestly; a
   check that cannot distinguish signal from noise says so.
6. **Challenge the provisional verdict.** Argue the other side once:
   what would make this evidence misleading, what did we not
   measure, who is not represented in the data? Then decide.
7. **Verdict and write it down.** Proceed / revise / drop, with the
   evidence and reasoning recorded where the project keeps decisions
   (ADR, Trellis task/memory, or research note). A dropped idea with
   recorded evidence will not be re-proposed next quarter.

## Scaling effort to stakes

Match the check to the cost of being wrong. A reversible tweak gets
a desk check and a flag; an irreversible migration, a pricing
change, or a new default behavior gets real data and a staged
rollout. State the stakes explicitly so the effort is a decision,
not a habit.

## Anti-patterns

- Research as delay: checks whose outcome cannot change the decision.
- Cherry-picked evidence; baselines chosen after seeing results.
- "Users will love it" with no metric and no refutation condition.
- Building the full thing to learn what a query could have told you.
- Verdicts with no record, so the same idea returns every quarter.
- Treating evidence as principles or goals: evidence checks claims,
  it does not set direction or define success.
