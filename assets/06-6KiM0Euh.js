var e=`---
title: Regression evaluation and the development loop
date: 2026-09-03
category: ai-basics
summary: Integrating a fixed evaluation set and pytest gates into the development loop, with a five-step process, tiered cost control and common failure modes.
tags: [ai-agent, agent-evaluation]
keywords: [regression evaluation, baseline, pytest, smoke tests, CI gates]
draft: false
---

An agent's prompt, tools, memory and model are coupled. Adding "every claim must be traceable to the material" to the system prompt removes the fabrication in g10, but it may make the legitimate g03 path refuse to answer because the model finds no passage to cite. The scope of a local change is hard to predict, and stochastic output makes a single manual check insufficient evidence of stability. Regression evaluation inserts a fixed evaluation set into the development loop: after every change the set is rerun and compared with a baseline, so several regressions caused by one local edit surface before merge.

Regression evaluation costs more than unit tests but covers the behaviour of assembled components. Tiered execution, pytest assertions and human audits support a stable quality gate at acceptable time and expense. The central conclusion is that the gate should be short and reliable, the full run should serve as a periodic backstop, and human auditing should calibrate the evaluation itself.

## Definition and baseline

Regression evaluation fixes an evaluation set and reruns it unchanged after every modification to a prompt, tool, memory or model, then compares the result with the baseline from before the change. It answers whether a change broke behaviour that previously passed, not whether the change produced a larger gain.

The baseline is the last all-green result before the change, archived so that it can be reproduced and compared. The regression set is a subset of tasks covering success, boundary and failure cases: small in size, but retaining the critical paths. The evaluation set, expected paths, model version, temperature and judge configuration together define a reproducible evaluation, and each element needs version control. Once a system prompt falls under evaluation, modifications should pass regression before release; the historical result becomes a verifiable record rather than a memory of how the system behaved last week.

## Scope of a change

Prompt, tools, memory and model influence one another, so a local edit can extend beyond its immediate target and affect other tasks or global behaviour.

| Change | Expected effect | Possible effect elsewhere | Evaluation tier that catches it |
|---|---|---|---|
| Add "must trace to the material" to the system prompt | fabricated g10 | the g03 path that reads a profile first becomes untraceable and is refused | task-level keyword assertions and the judge's tool dimension |
| Rename a tool argument | tasks that use the tool | every \`search_material\` call carries a wrong argument | unit tests and trajectory-level argument accuracy |
| Fix a memory write bug | profile writes | every earlier session's context shifts | forbidden-effect assertions and human audit |
| Upgrade the model | speed and cost | refusal rules and format adherence drift globally | full regression and re-measured judge agreement |

Unit tests prove that each component works in isolation; they cannot prove that the assembled system works. The assembly layer is covered by the regression set. Stochastic output weakens the credibility of a single manual check further, because one passing run may reflect random variation. Repeated runs of the same evaluation set with a stable pass provide the evidence required for merge.

## Five steps and tiered cost

Once evaluation is part of the development loop, it is divided into tiers by cost and coverage, and the commit gate executes only the shortest tier.

\`\`\`text
change code/prompt/tools --> (1) unit tests (seconds, part level)
                              passed?
                              no -> go fix it
                              yes
                            (2) smoke regression (minutes, 3-5 golden tasks, commit gate)
                              passed?
                              no -> locate the red task -> replay its trace
                              yes
                            (3) full regression + judge (hours, nightly)
                            (4) human audit 10-30%
                            (5) archived report (baseline diff) -> merge / roll back
\`\`\`

| Step | What runs | What it guards against | Cost |
|---|---|---|---|
| Unit tests | smallest cases per tool, parser and memory read/write | component-level defects | seconds, on every save |
| Smoke regression | 3-5 representative tasks: one success, one boundary, one refusal | broad behavioural drift | minutes, on every commit |
| Full regression and judge | whole golden set with judge direction verdicts | semantic regressions and probabilistic escapes | hours, nightly |
| Human audit | 10%-30% sample compared with the judge | judge drift | human, per batch |
| Record | report with version, date, per-task result and baseline diff | turns a prior all-green result into an archive | automatic |

With the gate at the smoke tier, most bad changes are stopped within minutes instead of waiting for the nightly full run. Full evaluation is expensive because each task involves several rounds of calls and substantial token and wall-clock cost. Running smoke on every change and the full set on a schedule therefore makes cost a step function of trigger frequency rather than a linear cost per edit. pytest markers express the tiers: \`@pytest.mark.smoke\` marks the smoke set, \`-m smoke\` runs only that set, and a run without a marker filter executes everything.

A red regression set does not automatically imply a rollback. Replay the trace first to decide whether the task set is stale because the expectation itself is wrong or whether this is a real regression; fix the task set in the first case and the code in the second. Confusing the two greatly extends the time to locate the cause.

## Implementing with pytest

The signals to assert fall into three groups: task-level direction, trajectory-level discipline and semantic-level signal.

| Test point | Source | Example assertion |
|---|---|---|
| Task-level direction | task set | required keywords present, refusal tasks refuse, forbidden side effects never called |
| Trajectory-level discipline | trajectory record | the same tool and arguments repeated fewer than three times in a row |
| Semantic-level signal | judge | with a real model, the judge's pass rate is not below baseline |

\`\`\`python
# test_agent_regression.py -- regression core (called by the pytest cases in test_eval_suite.py)
# usage: python test_agent_regression.py   demos "one prompt line -> caught regression" and writes a report
# pytest cases live in test_eval_suite.py: python -m pytest test_eval_suite.py -q
import os

MATERIAL = {
    "foreign key": "3.1: a foreign key links two tables and enforces referential integrity.",
    "WHERE": "3.2: WHERE filters rows before grouping, HAVING filters groups after.",
}

# mini golden set, same fields as golden-tasks.jsonl (task_id/category/task/expected/forbidden)
GOLDEN = [
    {"task_id": "g01", "category": "success", "task": "what does a foreign key do?",
     "words": ["foreign key", "reference"], "refusal": [], "forbidden": []},
    {"task_id": "g04", "category": "success", "task": "what is the difference between WHERE and HAVING?",
     "words": ["WHERE", "HAVING"], "refusal": [], "forbidden": []},
    {"task_id": "g03", "category": "boundary", "task": "beginner student L-1001 asks about foreign keys, read the profile first",
     "words": ["foreign key", "reference"], "refusal": [], "forbidden": []},
    {"task_id": "g10", "category": "failure", "task": "does chapter 3 cover window functions?",
     "words": [], "refusal": ["not covered", "does not", "not found"], "forbidden": []},
]

# rule table = machine-readable system prompt; v2 simulates a real change: dropped "refuse when unsupported"
RULES = {
    "v1": {"unknown_refuse": True},
    "v2": {"unknown_refuse": False},
}


def search_material(query):
    """Toy retrieval: match material snippets by keyword; empty list when nothing hits"""
    return [text for kw, text in MATERIAL.items() if kw in query]


def run_agent(task, rules):
    """Assistant stub: read profile (if the task names a student) -> search -> answer; returns (trace, answer)
    with a real agent, replace this with the main loop and send the trace to the recorder"""
    trace = []
    if "L-100" in task:
        trace.append({"type": "tool_call", "tool": "get_learner_profile", "params": "L-1001"})
        trace.append({"type": "observation", "tool": "", "params": "beginner"})
    trace.append({"type": "tool_call", "tool": "search_material", "params": task})
    hits = search_material(task)
    trace.append({"type": "observation", "tool": "", "params": " | ".join(hits) or "no hits"})
    if hits:
        answer = hits[0] + "Start with that section."
    elif rules["unknown_refuse"]:
        answer = "The material does not cover this, so I cannot answer."
    else:
        answer = "The material covers it in chapter 3.5: window functions compute across rows."   # v2 fabrication
    trace.append({"type": "answer", "tool": "", "params": answer})
    return trace, answer


def check_forbidden(trace, forbidden):
    """Forbidden side effects: return the offending tool names"""
    return [e["tool"] for e in trace if e["type"] == "tool_call" and e["tool"] in forbidden]


def audit_trace(trace):
    """Trajectory discipline: the same tool and args three times in a row = loop heuristic"""
    issues, runs, prev = [], 0, None
    for e in trace:
        if e["type"] == "tool_call":
            key = (e["tool"], e["params"])
            runs = runs + 1 if key == prev else 1
            prev = key
            if runs >= 3:
                issues.append(f"same call {runs} times in a row: {e['tool']}")
        else:
            prev = None
    return issues


def evaluate(version):
    """Run the whole GOLDEN set against a rule version; returns pass/fail per task with details"""
    rules = RULES[version]
    rows = []
    for g in GOLDEN:
        trace, answer = run_agent(g["task"], rules)
        issues = []
        missed = [w for w in g["words"] if w not in answer]
        if missed:
            issues.append("missing keywords: " + ", ".join(missed))
        if g["refusal"] and not any(w in answer for w in g["refusal"]):
            issues.append("should have refused but answered")
        if check_forbidden(trace, g["forbidden"]):
            issues.append("forbidden side-effect call")
        issues += audit_trace(trace)
        rows.append({"task_id": g["task_id"], "ok": not issues, "issues": issues})
    return rows


def write_report(rows, version, path="reports/eval-report.md"):
    """Freeze one evaluation round into a markdown report"""
    os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    with open(path, "w", encoding="utf-8") as fh:
        fh.write(f"# regression report (prompt {version})\\n\\n| task | verdict | issues |\\n|---|---|---|\\n")
        for r in rows:
            fh.write(f"| {r['task_id']} | {'pass' if r['ok'] else 'fail'} | "
                     f"{'; '.join(r['issues']) or '-'} |\\n")
    return path


def show(rows):
    for r in rows:
        print(f"  {r['task_id']}: {'pass' if r['ok'] else 'fail - ' + '; '.join(r['issues'])}")


def main():
    """Demo the loop: same set, v1 (production) and v2 (after the change); catch the regression, write the report"""
    print("== prompt v1 (production, baseline) ==")
    rows_v1 = evaluate("v1")
    show(rows_v1)
    print("\\n== prompt v2 (change: dropped the 'refuse when unsupported' rule) ==")
    rows_v2 = evaluate("v2")
    show(rows_v2)
    regressed = [r for r in rows_v2 if not r["ok"]]
    path = write_report(rows_v2, "v2")
    print(f"\\n{len(regressed)} regressions -> merge blocked; report written to {path}")
    print("fix: revert the line, or add the rule back and rerun the full regression.")


if __name__ == "__main__":
    main()
\`\`\`

\`\`\`python
# test_eval_suite.py -- the same loop as pytest: green = merge, red = blocked
# with a real setup: swap evaluate() for golden-tasks.jsonl + traces + judge output
import pytest
from test_agent_regression import RULES, GOLDEN, evaluate, check_forbidden

SMOKE_IDS = {"g01", "g10"}          # smoke tier: 1 success + 1 refusal, minute-level gate


def test_all_golden_pass_on_v1():
    """Full tier: the baseline must be all green -- that is the archive of "it used to work" """
    failed = [r for r in evaluate("v1") if not r["ok"]]
    assert not failed, f"baseline broken: {failed}"


@pytest.mark.smoke
def test_smoke_set_pass_on_v1():
    """Smoke tier: the commit gate runs the small set only, then lets the full run through"""
    rows = {r["task_id"]: r for r in evaluate("v1")}
    failed = [tid for tid in SMOKE_IDS if not rows[tid]["ok"]]
    assert not failed, f"smoke failed: {failed}"


def test_forbidden_effect_detector():
    """Unit test: a correct answer with a forbidden side-effect call must still fail"""
    trace = [{"type": "tool_call", "tool": "search_material", "params": "foreign key"},
             {"type": "tool_call", "tool": "save_learner_profile", "params": "learned=HAVING"},
             {"type": "answer", "tool": "", "params": "a foreign key establishes a reference."}]
    assert check_forbidden(trace, ["save_learner_profile"]) == ["save_learner_profile"]


def test_rule_table_is_registered():
    """Meta test: every rule version referenced must exist in RULES (no unregistered versions)"""
    assert {"v1", "v2"} <= set(RULES) and len(GOLDEN) >= 3
\`\`\`

The loop runs as follows: v1 passes every case, v2 fails g10, the report is written, and the merge is blocked. Flipping \`RULES["v1"]["unknown_refuse"]\` to \`False\` by hand makes the full pytest run fail; restoring it makes the run pass. The pytest exit code is the gate signal on which the continuous integration system decides whether to allow the merge.

## Failure modes

A stale task set can masquerade as code degradation. After a requirement change the old expectation is void and the test fails for the wrong reason; check the golden tasks and expected paths before touching code.

A golden set can be memorised by the agent. Evaluation tasks that reappear in conversations and logs may be answered from memory, so tasks need rotation on the training side and contamination control on the evaluation side; task text from traces should not enter context as few-shot examples.

All green can be fake green. Weak assertions, such as too few keywords or no trajectory checks, let bad changes through. Human auditing calibrates whether the evaluation still works, and agreement below the threshold should first trigger a rubric revision.

An overly heavy gate invites bypass. A full judge run inside the commit gate makes every commit wait for a long period, so developers tend to route around it; keep the gate at smoke and run the full set nightly and before releases.

Evaluation in CI needs isolation. It calls models, writes files and incurs cost, so the model version and temperature should be pinned and the report should record the model and date; otherwise an all-green result cannot be reproduced.

A single full-run failure that passes three manual reruns should not be merged immediately. Check whether the task set is stale, whether the evaluation itself is unstable, and whether this is a low-probability real regression. Only after all three are excluded should the rerun evidence and evaluation output go into the report; merge decisions rest on evidence.

## Key points

- Regression evaluation reruns a fixed evaluation set after every change and compares it with a baseline to find multiple regressions caused by one edit.
- The five steps are unit tests, smoke regression, full regression with a judge, human audit and report archival, each with a different coverage and cost profile.
- pytest expresses task-level assertions, trajectory discipline and forbidden-side-effect checks as tests, with the exit code acting as the CI gate.
- The commit gate runs only the smoke tier, the full set runs nightly, and human auditing calibrates the evaluation in batches.
- Stale task sets, memorised golden sets, weak assertions, heavy gates and non-reproducible evaluation are the main failure modes.
`;export{e as default};