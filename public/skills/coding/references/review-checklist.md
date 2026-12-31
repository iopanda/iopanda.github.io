# Review checklist: your own work, then others'

Reference for the `coding` skill. The bottleneck is review, not
production. Make work easy to review, and review as if someone else
wrote it.

## Before presenting work

- [ ] Diff contains only the agreed scope. Nothing outside it moved:
      no drive-by reformatting, no unrelated dependency bumps, no
      debug leftovers.
- [ ] Build/tests actually run, output seen, results reported
      honestly — including failures and skipped checks.
- [ ] Counts and figures computed from the data, not remembered.
- [ ] Shared values changed everywhere they live (search for the old
      value/name across the repo, both languages if bilingual).
- [ ] Rendered/called/queried the real result, not just compiled it.
- [ ] Docs, specs, ADRs, and task state updated in the same change.
- [ ] Report states: what changed, what was verified, what is open,
      the one decision needed next.

## Reviewing a change (yours or a subagent's)

**Correctness**
- Does it do what the spec/task said — all of it, only it?
- Edge cases: empty, null, boundary, duplicate, concurrent,
  partial failure, retry after timeout.
- Error paths: errors handled or propagated with context, never
  swallowed silently; user-facing errors say what to do next.

**Design**
- Deep module or shallow pass-through? Deletion test applied?
- Interface simple, implementation hidden; no leaked internals.
- Naming in the domain's language; no new synonyms for old concepts.
- No abstraction for a hypothetical second implementation.

**Safety**
- No secrets in code, config, logs, or commits.
- Inputs validated at boundaries; outputs encoded for their context.
- Destructive operations scoped, confirmed, and reversible where
  possible; migrations have a rollback story.
- Dependencies: new ones justified, pinned, from official sources;
  licenses compatible.

**Operability**
- Logs/metrics/traces enough to debug at 3AM without the author.
- Timeouts and retry budgets on every external call.
- Feature can be disabled or rolled back without a redeploy of
  everything.

**Tests**
- New behavior has tests at the interface; bug fixes have a repro
  test that failed before the fix.
- Tests assert behavior, run fast, and do not flake.

## Giving feedback

- Findings in priority order: correctness, safety, design, style.
  One short reply from the author should be able to authorize fixes.
- Point at evidence: file, line, failing case, measured number.
  "Feels off" is a starting point, not a finding.
- Distinguish must-fix from worth-exploring from speculative, and
  say which is which.
- A review is read-only unless fixes were authorized. Do not quietly
  rewrite while reviewing.
