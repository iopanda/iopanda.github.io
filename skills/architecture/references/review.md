# Architecture review: evidence first, candidates not verdicts

Reference for the `architecture` skill. Reviewing an existing system
means deriving what it actually is, then judging it against its
requirements and recorded decisions — not against fashion.

## Scope before scanning

- Weight attention toward hot spots: files and areas that keep
  changing (walk `git log`), pain the team reports, and paths where
  incidents cluster. Deepening pays off where future change lands.
- Read the glossary and ADRs in the area first. Decisions recorded
  there are constraints until explicitly reopened.
- A review is read-only. Findings are not authorization to refactor.

## Derive the actual architecture

- Map components, dependency direction, data ownership, and
  communication from code and config — not from existing diagrams.
- Note layer violations, cycles, shared databases across boundaries,
  and seams that leak.
- Compare with the documented design. The gap between the two is a
  finding in itself.
- Trace concrete scenarios end to end: a normal request, a peak
  load, a dependency failure, a deploy/rollback, a schema migration.
  Watch where each strains.

## Lenses (report per lens; do not average away a red one)

- **Reliability** — failure modes, timeouts, retries, degraded
  modes, recovery tested or theoretical?
- **Security** — boundaries, authn/authz consistency, secrets,
  PII handling, blast radius of a compromise.
- **Performance** — bottlenecks with evidence, N+1s, cache
  correctness, capacity headroom against stated SLOs.
- **Cost** — what scales with usage, what idles, what surprises.
- **Operability** — observability, deploy/rollback safety, on-call
  burden, runbooks that match reality.
- **Changeability** — deep vs shallow modules, locality of recent
  changes, testability through interfaces, friction signals.

## Present candidates

For each candidate improvement:

- **Files/modules** involved
- **Problem** — the friction, with evidence (change history,
  incident, measured number)
- **Solution** — plain language, before/after picture (Mermaid)
- **Benefits** — locality, leverage, testability, operability
- **Cost and risk** — effort, migration, what could break
- **Strength** — Strong / Worth exploring / Speculative

End with a top recommendation: the one to tackle first and why.
If a candidate contradicts an ADR, mark it: "contradicts ADR-XXXX,
worth reopening because…" — only when the friction is real.

Then stop and ask which candidate to explore. The choice is the
owner's; walk the decision tree together once picked, and record
the outcome as an ADR either way when the reasoning would otherwise
be re-litigated.
