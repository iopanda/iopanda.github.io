var e=`---
title: Planning evaluation and budgeting: metrics, experiments, and cost ceilings
date: 2026-09-03
category: ai-basics
summary: Compares planning modes with completion, step count, invalid-step share, and token cost, then derives controlled experiments and runtime budget ceilings.
tags: [ai-agent, planning-reasoning, evaluation]
keywords: [planning evaluation, trajectory metrics, controlled experiment, budget ceiling, invalid steps]
draft: false
---

When the same task is solved by ReAct and by Plan-and-Execute, the better planning mode cannot be determined from an impression that one run feels steadier. Planning evaluation places both modes under the same controlled conditions and quantifies the difference with four metrics: completion rate, step count, invalid-step share, and token cost. Evaluation and budgeting perform the same accounting function: they price the computation spent on planning and convert the result into runtime controls.

These metrics connect directly to the guardrail parameters in chapter 05. Cost ceilings, call limits, and step limits all require a baseline, and that baseline comes from repeated runs of the same task under fixed conditions.

## Metrics and evaluation levels

Planning evaluation measures the trajectory quality of an agent's task execution. It checks whether the task succeeded at the task level and how the run proceeded at the trajectory level. Planning is the reasoning discussed in earlier chapters; evaluation assigns that reasoning a comparable measurement.

| Metric | Measures | How to compute | Question it answers |
|---|---|---|---|
| Completion rate | Whether the task was completed (task level) | successes ÷ total runs | Is this approach reliable? |
| Average steps | Efficiency (trajectory level) | mean steps per run | Did the run wander? |
| Invalid-step share | Action quality (trajectory level) | invalid actions ÷ total actions | Was the agent guessing? |
| Cost | Economics (trajectory level) | cumulative tokens or converted spend | Is this affordable long term? |

The four metrics cover reliability, efficiency, action quality, and economics. Task-level metrics answer whether the run succeeded, while trajectory-level metrics describe process and cost. A single run cannot produce a reliable completion rate.

Compared with evaluation of a single response, multi-step trajectory evaluation extends the object under measurement from one answer to an entire action history. That difference is one of the main distinctions between agent evaluation and model evaluation, and later chapters develop it further.

## Repeated runs and cost constraints

A single success may be accidental. Run the same task three times and ReAct may succeed once and fail twice; a single demonstration would not reveal the variation. Completion rate has to come from repeated runs.

An impression of improvement after a prompt change or a mode switch is equally unreliable. Without a fixed task set and fixed metrics, real improvement cannot be separated from random noise, and changes lack traceable evidence.

Cost is a hard constraint. ReAct pays for a full inference per action and P&E pays for one execution call per step, so the two modes consume resources differently. Without quantification, budget problems surface at runtime as timeouts and bills. In the teaching-assistant case, a team replaced ReAct with P&E on the grounds that it felt faster; after launch, timeouts increased, and because neither steps nor tokens had been recorded, the team could not locate the change. Evaluation makes every change defensible with data.

## Controlled experiment and metric definitions

The experiment lets only the planning mode vary. Task text, model, temperature, tool set, and data snapshot remain fixed. Each mode runs at least three times; more samples make the completion rate more credible, while variance analysis and significance testing belong to the later evaluation system.

Each run records one structured log entry:

\`\`\`json
{"mode": "react", "steps": 8, "invalid": 1, "tokens": 9800, "success": true}
\`\`\`

Metric definitions come before counting. A step in ReAct is one complete Thought → Action → Observation cycle; in P&E it is one claim of a plan item by an executor. Because the units differ, a comparison must use the same task and the same recorder.

An invalid step includes a parse failure, a tool error such as bad arguments or a missing file, and a detour unrelated to the goal. A retry triggered by a transient error counts as a valid step because retry is part of the handling policy; only repeated occurrences of the same error count as invalid.

For cost, prefer tokens over money. Under one model the two are close to linearly related, and tokens are unaffected by a change in pricing. Convert to money only when comparing models.

## Reference implementation and interpretation

The tool below summarises run logs into a comparison table and conclusion points.

\`\`\`python
"""plan_eval.py — a small planning-evaluation tool: summarise run logs into a comparison table.
Log format: {"steps","invalid","tokens","success"};
usage: python3 plan_eval.py [react.json plan_execute.json]; built-in sample when no args."""
import json
import statistics
import sys

def load_runs(path):
    """Read a JSON array of run logs."""
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)

def metrics(runs):
    """The four core metrics: completion, mean steps, invalid share, mean token cost."""
    n = len(runs)
    total_steps = sum(r["steps"] for r in runs)
    return {
        "n": n,
        "done": sum(1 for r in runs if r["success"]),
        "completion": sum(r["success"] for r in runs) / n,
        "avg_steps": statistics.mean(r["steps"] for r in runs),
        "invalid_rate": sum(r["invalid"] for r in runs) / total_steps if total_steps else 0.0,
        "avg_tokens": statistics.mean(r["tokens"] for r in runs),
    }

def show_row(name, m):
    print("| %s | %d/%d = %.0f%% | %.1f | %.0f%% | %.0f |" % (
        name, m["done"], m["n"], m["completion"] * 100,
        m["avg_steps"], m["invalid_rate"] * 100, m["avg_tokens"]))

def conclude(react, pe):
    print("\\n== conclusions ==")
    if pe["completion"] > react["completion"]:
        print("- P&E completes more: the task decomposes up front, planning first is steadier")
    elif react["completion"] > pe["completion"]:
        print("- ReAct completes more: the task involves exploration, on-the-fly decisions are more flexible")
    else:
        print("- completion tied: compare cost and efficiency, do not stop at success")
    cheaper = "P&E" if pe["avg_tokens"] < react["avg_tokens"] else "ReAct"
    print("- mean cost: %s is cheaper (%.0f vs %.0f tokens); budget ceiling ~ mean x 1.5-2" % (
        cheaper, react["avg_tokens"], pe["avg_tokens"]))
    if react["avg_steps"] > pe["avg_steps"]:
        print("- P&E takes fewer steps; the invalid share shows how strongly the plan constrains actions")
    else:
        print("- ReAct takes fewer or equal steps: planning overhead bought no efficiency, consider reverting")

SAMPLE = {   # built-in sample: three simulated runs each of the same 5-step task; replace with real logs
    "react": [
        {"steps": 7, "invalid": 2, "tokens": 9100, "success": True},
        {"steps": 9, "invalid": 1, "tokens": 12300, "success": True},
        {"steps": 12, "invalid": 4, "tokens": 15800, "success": False},
    ],
    "plan_execute": [
        {"steps": 6, "invalid": 0, "tokens": 7400, "success": True},
        {"steps": 6, "invalid": 1, "tokens": 7900, "success": True},
        {"steps": 7, "invalid": 1, "tokens": 8600, "success": True},
    ],
}

def main():
    if len(sys.argv) >= 3:
        data = {"react": load_runs(sys.argv[1]), "plan_execute": load_runs(sys.argv[2])}
    else:
        data = SAMPLE   # no args: demo the format, then swap in real logs
    react_m = metrics(data["react"])
    pe_m = metrics(data["plan_execute"])
    print("| mode | completion | mean steps | invalid share | mean tokens |")
    print("|---|---|---|---|---|")
    show_row("ReAct", react_m)
    show_row("Plan-and-Execute", pe_m)
    conclude(react_m, pe_m)

if __name__ == "__main__":
    main()
\`\`\`

Three aspects of the code matter. metrics compresses several runs into four numbers and reports successes over total alongside the completion rate for manual checking. conclude emits conclusions in the order completion, cost, steps, matching the reading order below. With no arguments, the script demonstrates the output format on a built-in sample; with real log paths, it processes actual data.

Interpret results in a fixed order: compare completion rate first, because reliability takes priority; if it ties, compare mean cost; if cost is close, compare mean steps and invalid-step share; if all differences are small, choose the simpler implementation.

Derive the budget ceiling from successful trajectories. Use the mean cost of successful runs times 1.5 to 2 as the runtime cost ceiling, with failed trajectories providing a reference for a breaker threshold. Apply the same method to steps. The max_calls and max_tokens parameters in the chapter 05 guardrails come from this baseline. The factor should be adjusted against the breaker rate: a tight value interrupts normal tasks frequently, while a loose value leaves anomalous consumption unconstrained.

## Statistical bias and experimental limits

| Symptom | Cause | Response |
|---|---|---|
| Huge variance across three runs | Sample too small or task too hard | Add runs, confirm task stability first, and scope the conclusion to the current sample |
| Both modes at 100% completion | Task too simple; a ceiling effect | Lengthen the task or inject failures so that steps and cost diverge |
| Tokens do not match the invoice | Inconsistent accounting (whether retries and observations are counted) | Use one recorder and include retry calls and tool returns |
| Invalid-step counts differ between reporters | Definition is ambiguous | Write the decision rule into the report before counting |
| Evaluation tasks drift from real work | Sample bias | Cover representative cases such as lookup, computation, and document search |

These limits mean that an evaluation result holds for the given task distribution, model, and recording definitions. Extrapolating to real tasks requires a similar distribution and retained trajectory logs for review.

## Key points

- Planning evaluation covers both task-level completion and trajectory metrics such as steps, invalid-step share, and cost.
- Completion rate must come from repeated runs; a fixed task set and fixed metrics separate improvement from noise.
- A controlled experiment varies only the planning mode and requires one task, recorder, and definition across modes.
- Read results in the order completion rate, cost, steps, and invalid-step share.
- Set the budget ceiling at 1.5 to 2 times the mean cost of successful trajectories, with failed trajectories as a breaker reference.
`;export{e as default};