# Feedback loops: tests, types, and looking at the result

Reference for the `coding` skill. Without feedback on how code
actually runs, an agent flies blind. The rate of feedback is the
speed limit — invest in making feedback fast and trustworthy.

## The loop stack

From cheapest to most expensive; use all that apply:

1. **Static types and linters** — seconds. Catches whole classes of
   mistakes before anything runs. Keep them strict; a suppressed
   warning needs a reason in the code.
2. **Unit tests** — seconds to minutes. Pin behavior at module
   interfaces, not implementation details.
3. **Integration tests** — minutes. Real boundaries: database,
   queues, HTTP contracts, file formats.
4. **End-to-end / browser checks** — minutes. The user-visible path,
   at desktop and mobile widths for UI.
5. **Production signals** — logs, metrics, error rates after deploy.
   A change is not done when it merges; it is done when it behaves.

If a loop is slow or flaky, fixing the loop is part of the task, not
a distraction from it. Flaky tests get fixed or quarantined with an
owner and a date — never silently retried into green.

## Test-first, where it counts

Red–green–refactor for behavior that matters:

1. Write the failing test that describes the behavior.
2. Run it; watch it fail for the right reason (red).
3. Write the smallest code that passes (green).
4. Refactor with the test as a safety net.

Good tests:

- Name the behavior, not the method: "rejects expired tokens", not
  "test_validate_2".
- Arrange–act–assert, one behavior per test, no shared mutable state.
- Assert on outcomes through the public interface. A test that breaks
  on every refactor is testing implementation.
- Cover the edges the design promised: empty, boundary, duplicate,
  concurrent, failure of each dependency.
- A bug fix starts with a test that reproduces the bug. No repro, no
  confidence the fix fixed anything.

Where test-first is a poor fit (exploratory spikes, visual layout,
glue code), say so and use the next-best loop — a runnable check, a
screenshot comparison, a manual verification script — instead of
pretending coverage exists.

## Looking at the result

- UI: render it. Check the changed page and every surface sharing
  the changed value, at desktop and mobile widths, for overflow,
  clipping, alignment, and empty/loading/error states.
- APIs: call them. Real request, real response, error cases included.
- Data changes: query before and after; count rows; check the
  migration on a copy, not first in production.
- Performance claims: measure with a stated workload. "Should be
  faster" is not a result.

## Debugging loop

1. **Reproduce** reliably. Intermittent means you do not understand
   it yet; add logging or a harness until it reproduces.
2. **Narrow**: bisect (code, data, config, time) until the failing
   surface is small.
3. **Hypothesize** one cause at a time; design the cheapest check
   that could prove it wrong.
4. **Fix the root cause**, not the symptom. Ask "why" until the
   answer is a mechanism, not a person or a coincidence.
5. **Pin it**: add the regression test, note the pitfall where the
   next session will find it (spec, ADR, or project memory).

Do not shotgun changes hoping one sticks. Each change while debugging
is an experiment with an expected outcome stated in advance.
