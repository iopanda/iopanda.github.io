# Pattern selection: choose by forces, not fashion

Reference for the `architecture` skill. A pattern is a named
trade-off. Choose by the forces in the requirements; state what the
pattern costs as plainly as what it buys.

## Shape of the system

- **Modular monolith** — default. One deployable, clear internal
  modules with enforced seams. Buys: simple operations, easy
  refactoring, transactional consistency. Costs: single scaling unit,
  team coordination as it grows. Split later along proven seams.
- **Microservices** — when team boundaries, independent scaling, or
  fault isolation force distribution. Buys: independent deploy and
  scale per service. Costs: distributed-systems tax everywhere —
  network failure, eventual consistency, observability, versioning.
  Never as a starting point for a small team.
- **Event-driven** — when reactions to facts outnumber direct
  requests, or producers must not wait for consumers. Buys:
  decoupling, audit trail, replay. Costs: ordering, idempotency,
  debugging across time, schema evolution discipline.
- **Serverless/functions** — spiky, event-shaped, low-ops workloads.
  Buys: no idle cost, managed scaling. Costs: cold starts, platform
  lock-in, awkward long-running or stateful work.
- **Agent/harness systems** — the harness is architecture: context
  management, memory routing, tool boundaries, verification loops,
  cost/latency budgets. Design how output is checked, not only how
  it is produced. Deterministic code around a probabilistic core;
  every autonomous step needs a budget and a stop condition.

## Data

- **Relational by default** — constraints and transactions are
  features. Reach for document/key-value/search/time-series when the
  access pattern proves the need, and record the proof in an ADR.
- **Cache** — only with an invalidation story and a staleness budget.
  A cache without one is a bug with good performance.
- **Queue** — to absorb spikes and decouple; every queue needs a
  dead-letter path, idempotent consumers, and a backlog alarm.
- **CQRS / event sourcing** — when read and write models genuinely
  diverge or history is the product. Costs: two models to keep
  consistent, replay tooling, team learning curve. Not a default.

## Communication

- Synchronous for queries and commands needing an immediate answer;
  asynchronous for facts and long work. State the choice per seam.
- Every external call: timeout, retry budget with backoff and
  jitter, circuit breaker where failure cascades, idempotency key
  where retries can duplicate effects.
- APIs versioned from day one; breaking changes get a migration
  path, not a flag day.

## Cross-cutting, decided once

Authentication/authorization, error model, logging/metrics/tracing
(OpenTelemetry conventions), configuration, secrets, feature flags.
Decide centrally, apply uniformly; per-component reinvention is how
systems become unoperable.

## Anti-patterns to call out

- Distributed monolith: services that must deploy together.
- Shared database across service boundaries.
- Abstraction layers for hypothetical second implementations.
- Designing for hypothetical scale while ignoring operability.
- Diagrams that describe the intended system while the code does
  something else.
