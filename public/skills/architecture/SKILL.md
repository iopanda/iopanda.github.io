---
name: architecture
description: How iopanda wants system design and architecture done — requirements and trade-offs first, domain language, deep modules, C4-style diagrams, ADRs, failure modes, SLOs, and evidence-based reviews. Use when designing a system, reviewing architecture, choosing technology, or recording a decision.
---

# Architecture

This is how I want system design and architecture work done. It fuses
my own rules with the best of the most-starred public architecture
skills (mattpocock/skills' improve-codebase-architecture and
domain-modeling, Jeffallan/claude-skills' architecture-designer,
github/awesome-copilot's architecture-blueprint-generator,
microsoft/hve-core's architecture skill, and
muratcankoylan/Agent-Skills-for-Context-Engineering for agent systems)
— adapted, not copied.

Architecture is the set of decisions that are expensive to reverse.
Everything else is implementation. Spend design effort in proportion
to reversal cost, and no more.

## Start from requirements, not patterns

- Gather functional requirements, non-functional requirements, and
  constraints before proposing anything. Verify coverage before
  proceeding; design without understood requirements is decoration.
- Make NFRs explicit and numeric where possible: expected load and
  growth, latency budget, availability target, data volume and
  retention, consistency needs, security and compliance constraints,
  team size and skills, budget, deadlines.
- Distinguish real scale from hypothetical scale. Do not over-engineer
  for traffic that may never come; note the trigger that would make
  you revisit (for example "shard when writes pass X/s"), and design
  the seam where that change will land.
- Ask the grilling questions early: what breaks first, who operates
  this at 3AM, what must never happen, what can be eventually
  consistent, what is the cost of being wrong.

## Speak the domain's language

- Build a shared language with the domain: a glossary (GLOSSARY.md or
  the project's equivalent) where each term means one thing. Use
  those terms in conversation, diagrams, module names, and code.
- Challenge fuzzy language as it appears: when a word means two
  things, split it; when two words mean one thing, merge them.
  Qualify generic nouns (which "account"? which "order"?).
- Model bounded contexts: inside a context, terms are precise;
  across contexts, translate explicitly at the seam instead of
  leaking one context's model into another.
- Discuss concrete scenarios, not abstractions: walk a real request,
  a real failure, a real migration through the design and watch where
  it strains. Cross-reference claims against the actual code and data.

## Deep modules, honest seams

- Prefer deep modules: a lot of functionality behind a simple
  interface. Shallow modules — interface nearly as complex as the
  implementation — are where complexity hides and bugs breed.
- Apply the deletion test to anything suspected shallow: if deleting
  it would concentrate complexity, it earns its keep; if complexity
  just moves, it was a pass-through.
- One adapter is a hypothetical seam; two adapters make it real.
  Do not build abstraction layers for a second implementation that
  does not exist.
- Locality and leverage are the payoffs: related change should land
  in one place (locality), and one interface should serve many
  callers (leverage). The interface is the test surface — if a module
  is hard to test through its interface, the interface is wrong.
- Watch for friction signals: understanding one concept requires
  bouncing between many small modules; tightly coupled parts leak
  across seams; pure functions extracted for testability while real
  bugs hide in how they are called.

## Design the whole system, in layers

For a new system or a major change, cover these explicitly — briefly
where the answer is obvious, in depth where it is not:

1. **Context and boundaries** — who and what the system talks to,
   what it owns, what it deliberately does not own.
2. **Components and responsibilities** — each part's purpose, its
   interface, and what it hides. Dependency direction matters:
   dependencies point toward stability; no cycles; layer violations
   are findings, not style choices.
3. **Data architecture** — domain model, entity relationships,
   ownership of each dataset, access patterns, caching and its
   invalidation, validation at boundaries, migration path.
4. **Communication** — synchronous vs asynchronous and why, protocols,
   API versioning, idempotency, ordering, backpressure, retries with
   budgets (never unbounded).
5. **Cross-cutting concerns** — authentication and authorization,
   error handling and resilience, logging/metrics/tracing,
   configuration, secrets. Decide these once, centrally, not per
   component.
6. **Failure modes** — for each dependency: what happens when it is
   slow, down, or lying. Timeouts everywhere; partial failure is the
   normal case in distributed systems. Design the degraded mode, not
   just the happy path.
7. **Operations** — deployment, rollback, observability, on-call
   burden, operational complexity and cost. A design the team cannot
   operate is not a design.

## Diagrams that tell the truth

- Use C4-style zoom levels: system context, containers, components,
  and code only where it earns its place. One diagram, one level,
  one audience.
- Mermaid is the default notation (text, diffable, renders anywhere).
  Show data flow and dependency direction, not just boxes.
- Diagrams must reflect the actual implementation, not the intended
  one. When reviewing an existing system, derive the picture from
  code and config first, then compare with the documented design;
  the gap is a finding.
- Keep diagrams few and current. A stale diagram is worse than none:
  update it in the same change that moves the architecture, or
  delete it.

## Decisions get ADRs

- Every significant, hard-to-reverse decision gets a short
  Architecture Decision Record: context, decision, alternatives
  considered, consequences (positive and negative), and the
  trade-off being accepted. Status: proposed, accepted, superseded.
- Evaluate trade-offs, not just benefits. "We chose X" without "over
  Y, because Z, accepting W" is not a decision record.
- Offer an ADR when a rejected option would otherwise be re-suggested
  by every future reviewer; skip ADRs for ephemeral or self-evident
  choices.
- Respect existing ADRs: do not re-litigate them silently. If new
  friction genuinely warrants reopening one, say so explicitly and
  mark the conflict.

## Technology selection

- Never choose technology without evaluating alternatives against the
  stated NFRs: fit, operational cost, team familiarity, ecosystem
  health, exit cost. Boring technology is a feature.
- Database selection follows access patterns and consistency needs,
  not fashion: relational by default; document, key-value, search,
  or time-series when the workload proves it.
- Monolith first unless distribution is forced by team boundaries,
  independent scaling, or fault isolation. Microservices are an
  organizational pattern with a distributed-systems tax; pay it only
  when it buys something named.
- For AI/agent systems, the harness matters as much as the model:
  context management, memory routing, tool boundaries, verification
  loops, and cost/latency budgets are architecture decisions. Design
  how the agent's output is checked, not only how it is produced.

## Reviewing existing architecture

- Scope before scanning: weight attention toward hot spots — the
  parts that change most (check commit history) and hurt most.
  Deepening a module pays off where future change lands.
- Read the glossary and ADRs in the area first. Explore organically
  and note friction; do not run a rigid checklist over everything.
- Present candidates, not verdicts: for each, the files involved,
  the problem, the proposed change in plain language, benefits in
  terms of locality/leverage/testability, a before/after picture,
  and a recommendation strength (strong, worth exploring,
  speculative). End with the one you would tackle first and why.
- A review is read-only. Findings are not authorization to refactor;
  the choice of what to fix is mine. When I pick one, walk the
  decision tree with me: constraints, dependencies, the shape of the
  deepened module, what tests survive.
- Well-Architected lenses for the pass: reliability, security,
  performance efficiency, cost, operational excellence,
  sustainability. Report per lens; do not average away a red one.

## SLOs and performance

- Define SLOs from user experience, not from what the system happens
  to achieve: availability and latency percentiles with an error
  budget, and what happens when the budget burns.
- Load-test plans state the workload model, the bottleneck
  hypothesis, and the pass criteria before running. Capacity numbers
  without a workload are fiction.
- Telemetry follows open conventions (OpenTelemetry): structured
  logs, metrics, traces with correlation IDs, and no PII in
  telemetry by default.

## Output shape

When presenting a design, give:

1. Requirements summary (functional, non-functional, constraints)
2. Diagram (Mermaid, right C4 level)
3. Key decisions with trade-offs (ADR format for the significant ones)
4. Technology recommendations with rationale and alternatives
5. Failure modes and degraded behavior
6. Risks, open questions, and the triggers that would reopen a
   decision

Keep it as short as the decision allows. A one-page design that is
read beats a thirty-page one that is filed.

## Principles behind this

- Architecture is trade-offs made explicit. If a design has no stated
  downside, it has not been thought through.
- Complexity is the enemy; entropy accelerates when agents write
  code. Invest in design every day, in small amounts, where change
  actually lands.
- The bottleneck is review, not production — so make designs easy to
  review: small surfaces, honest diagrams, recorded reasons.
- Understand the mechanism before reaching for the framework.
  Old-school programming, new tools.

## References
Load only the reference the task needs:
- references/adr-template.md — when and how to write ADRs, template
- references/nfr-checklist.md — non-functional requirements with numbers
- references/patterns.md — pattern selection by forces, anti-patterns
- references/review.md — evidence-based architecture review procedure
URLs: https://iopanda.github.io/skills/architecture/references/<file>
