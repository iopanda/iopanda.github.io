---
name: project-goals
description: Define and maintain measurable project and subsystem goals — what success is, in numbers, with baselines and guardrails — and judge work against them. Use when starting a project, scoping a feature, deciding whether work is done, or when "better" needs a definition.
---

# Project Goals

One of the three foundation skills (with `design-principles` and
`empirical-research`) that Lauren Tan (poteto) argued an autonomous
agent most needs: principles decide, goals measure, evidence checks.
This version is adapted for iopanda's projects, informed by public
implementations of the same idea.

Goals answer: how will we know this worked, and how much is enough?
Without them, "improve the experience" gives an agent no stopping
rule and no way to tell a good trade from a bad one.

A goal is not a wish. A goal has a metric, a baseline, a target, a
timeframe, and a guardrail — what must not get worse while the
metric improves:

> Raise mobile filter usage from 12% to 18% within one quarter,
> while p75 LCP stays under 2.5s and error rate does not rise.

## Where goals live

One canonical file, in order of preference:

1. `GOALS.md` at the repo root
2. `docs/GOALS.md`
3. A `## Goals` section in `AGENTS.md` / `CLAUDE.md` if short

In a Trellis-managed repo, keep goals with the project specs under
`.trellis/` and link to them. One source of truth; link, never copy.

## Defining goals

1. **Start from the outcome, not the output.** "Ship the new search"
   is output. "Users find the right item in under 30 seconds" is
   outcome. Goals measure outcomes; tasks produce outputs.
2. **Cover the project and its subsystems.** A project goal with no
   subsystem goals cannot guide daily decisions; subsystem goals
   with no project goal optimize locally against the whole.
3. **Every goal gets five fields:** metric, baseline (measured, not
   guessed), target, timeframe, guardrails. If the baseline is
   unknown, the first task is measuring it.
4. **State non-goals explicitly.** What this phase deliberately does
   not do is as decision-guiding as what it does. Agents fill
   silence with scope.
5. **Keep the list short.** Three to five project goals. A goal
   everything serves is a goal nothing is judged by.
6. **Get sign-off.** Goals encode the human's definition of success.
   Draft, present, let them edit, then write the file.

## Using goals to judge work

- Before starting: which goal does this serve, and how will the
  change show up in its metric? Work serving no goal needs a reason
  or a goal change, stated out loud.
- While choosing between options: prefer the one with the better
  expected movement on the goal per unit of cost and risk — and
  check guardrails before celebrating the metric.
- Deciding done: done means the metric moved (or the measurement
  proves it cannot), not that the code merged. If measurement lags
  the change, say when the verdict will be readable and who checks.
- When a goal is met, missed, or overtaken by events, update the
  file in the same session. Stale goals mislead every future agent.

## Maintaining goals

- Review on a cadence matched to the timeframe; record progress
  against baseline, not vibes.
- Changing a target is allowed; changing it silently to declare
  victory is not. Record the change and the reason.
- Guardrails that keep being breached mean the goal or the approach
  is wrong. Surface it with evidence.

## Anti-patterns

- Vanity metrics: numbers that rise regardless of user value.
- Targets without baselines, deadlines without owners.
- Goals copied from another project or a template.
- Optimizing the metric by damaging the guardrail (Goodhart's law
  with extra steps).
- Treating goals as principles or evidence: goals measure success,
  they do not decide trade-offs or prove a claim true.
