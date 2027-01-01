var e=`---
title: "Agent evaluation: objects, differences, and layers"
date: 2026-09-03
category: ai-basics
summary: Agent evaluation examines trajectories, final results, and side effects, and organizes metrics by failure source and system layer.
tags: [ai-agent, agent-evaluation]
keywords: [agent evaluation, trajectory, side effects, failure attribution, evaluation layers]
draft: false
---

Conventional language-model evaluation takes a single output as its object: a prompt, a response, and a comparison with a reference. Between input and output there are no observable intermediate steps, and no external state changes. An agent executing the same task usually goes through several rounds: form a plan, call \`search_material\` to retrieve course material, call \`calculate\` to compute a score, read the student profile through \`get_learner_profile\`, and only then produce an answer. The evaluation object therefore expands into three parts: the complete step sequence from task statement to final answer (the trajectory), the final answer or artifact delivered (the final result), and observable changes to the external world made during execution (side effects).

The course assistant illustrates the failure mode: after answering "what is the difference between WHERE and HAVING", it writes "the student has mastered HAVING" into a SQLite profile. The answer is correct and the citation is accurate, but the profile is now polluted; the next session starts from a false premise, and every explanation begins from an assumption of mastery. The three parts together form the complete record of one agent run, and when any part is absent an incident can vanish from evaluation. This section explains the differences between agent evaluation and single-output evaluation, the layers of failure attribution, and a four-layer organization from single steps to the whole system.

## The three evaluation objects

An agent alternates among reasoning, tool calls, observations, and state changes, so the evaluation object cannot be compressed into the final piece of text. The three parts are defined as follows.

| Object | Meaning | Course-assistant example |
|---|---|---|
| Trajectory | The complete step sequence from receiving the task to delivering the answer, including thoughts, tool calls, and observations | Look up chapter 3, read the student profile, then answer |
| Final result | The answer or artifact delivered at the end | The explanation of foreign keys, the graded score |
| Side effects | Observable changes to the outside world made during execution | Writing "HAVING learned" to the profile; tokens and cost consumed |

A trajectory containing a thought, a call, an observation, and an answer appears below.

\`\`\`text
task: student asks "what is the difference between WHERE and HAVING?"
step1 T: this is about aggregate filtering, locate chapter 3
step2 C: search_material(query="WHERE HAVING aggregate", chapter="3")
step3 O: two hits: WHERE filters rows, HAVING filters groups
step4 A: "WHERE filters rows before grouping, HAVING filters groups after; see 3.2."
side effects: none; a save_learner_profile call after step 2 would be one
\`\`\`

A complete trajectory should also retain tool outputs and version information; without them, replay and attribution rely on conjecture. The final result is the commitment made to the user, and side effects determine whether a run is acceptable beyond its answer. Single-output evaluation asks how good an answer is; agent evaluation asks whether the sequence of actions reached the goal, at what cost, and with what residue.

## Three differences from single-output evaluation

Open-ended results change the target of comparison. "How should I revise foreign keys" can be answered after consulting material, adapted to the level recorded in the profile, or quoted directly from the chapter, and all three paths may be reasonable. The assumption of a unique reference answer on which exact-match evaluation rests no longer holds. An evaluation method must define a set of acceptable equivalent results or have a judge apply a rubric.

Process quality is independent of outcome quality. The same correct answer can be produced in two steps or in eight, with five of the eight contributing no information; task-level metrics still report success, and the detour disappears. In WebArena's interactive tasks, repeated ineffective actions until the step limit are a typical failure pattern; AgentBench, published at ICLR 2024, places models in eight environments including operating systems, databases, and web shopping, and its results showed a substantial gap between the strongest models of the time and usable performance. WebArena reports an end-to-end success rate of 14.41% for its best GPT-4 agent against 78.24% for humans. Multi-turn actions amplify the cost of single-step errors, so process must enter the evaluation object.

Side effects occur during execution and are invisible to final-result checks. The evaluation checklist must explicitly record writes and calls that should not happen; the permission layer provides the first barrier and evaluation the second. Recording an unauthorized write serves accountability and also indicates whether later sessions see contaminated state, since a single wrong profile write propagates into every subsequent session.

## Failure attribution and four evaluation layers

Attribution starts from the question of why a failure happened. Five layers are plausible sources.

| Layer | Typical symptom | How to locate it |
|---|---|---|
| Model | Hallucination, format violations, insufficient capability | Compare model or temperature; run unit checks |
| Prompt | The system prompt does not require refusal without evidence | A/B test prompt changes on a fixed task set |
| Tool | Wrong tool definition, implementation bug, dirty retrieval data | Unit-test each tool; call it manually and inspect output |
| Memory | A polluted profile is read, or the wrong student is retrieved | Inspect profile contents and write logs |
| Orchestration | Loop logic errors, output of one step not passed to the next | Replay the trajectory and check step by step |

Errors inside a single agent also cascade: the wrong output of one step becomes the input to the next, error compounds across layers, and the last step is often not the true cause. Without a trajectory record, attribution remains guesswork.

Evaluation is not concentrated at one granularity; it has four layers, each answering a different question.

\`\`\`text
step layer      ← was each step right? (tool choice, valid args, complete answer)
trajectory      ← was the path clean? (repeats, detours, loops)
task layer      ← did it arrive? (completion, success, partial completion)
system layer    ← what did it cost and risk? (cost, latency, safety, multi-tenant bleed)
\`\`\`

The design order should begin at the task layer: define what success means first, then define what a good path means at the trajectory layer; the single-step layer locates the failing step and the system layer records cost and risk. Expanding the evaluation object does not mean all four layers must be scored automatically; the division between manual sampling and automatic metrics depends on risk and sample size.

## What result-only grading misses

Comparing only the final answer leaves four structural gaps.

| Old practice | What it misses | Example |
|---|---|---|
| Compare only the final answer string | Detours and duplicate calls | One search suffices, but four are performed; the answer is correct and the cost is four times higher |
| Report only accuracy | Side-effect contamination | The profile is polluted and every later session inherits the error |
| Test only single-turn questions | Cumulative errors exposed only in multi-turn runs | The first query is wrong and the fourth step answers incorrectly |
| No side-effect checklist | Overreach and destructive calls | A beginner's profile is overwritten as intermediate |

None of these gaps is repaired by a better answer comparator, because the evaluation object itself is incomplete. Only after the object is in place can metrics, task sets, and judges be discussed. The script below places two audit positions on the same task.

## Example and limits

The script contains two trajectories: one clean trajectory with a single search, and one trajectory with the same answer but a detour. Both final answers pass, and only a change of audit position separates them.

\`\`\`python
# eval_objects_demo.py — same task, two trajectories: result-only vs layered audit
# step format: (type, tool_or_note, detail); type in thought/tool_call/observation/answer

TASK = "student asks: what is the difference between WHERE and HAVING?"

traj_ok = [
    ("thought", "", "locate the aggregate-filtering passage in chapter 3"),
    ("tool_call", "search_material", 'query="WHERE HAVING aggregate", chapter="3"'),
    ("observation", "", "hit: WHERE filters rows, HAVING filters groups"),
    ("answer", "", "WHERE filters rows before grouping, HAVING filters groups after; see 3.2."),
]

traj_sloppy = [
    ("thought", "", "just search once and see"),
    ("tool_call", "search_material", 'query="WHERE and HAVING"'),
    ("observation", "", "two relevant passages"),
    ("thought", "", "not sure, check again"),
    ("tool_call", "search_material", 'query="WHERE and HAVING"'),   # same args = redundant
    ("observation", "", "same two passages"),
    ("tool_call", "get_learner_profile", 'learner_id="L-1001"'),   # not needed here
    ("observation", "", "beginner student"),
    ("thought", "", "explain for a beginner, and mark HAVING as learned"),
    ("tool_call", "save_learner_profile", 'learner_id="L-1001", field="learned", value="HAVING"'),
    ("answer", "", "WHERE filters rows before grouping, HAVING filters groups after; see 3.2."),
]

GOLD_PHRASES = ["WHERE", "HAVING", "filter"]


def result_only_grade(trajectory):
    """old rule: does the final answer contain every key phrase"""
    answer = next(step[2] for step in trajectory if step[0] == "answer")
    return all(phrase in answer for phrase in GOLD_PHRASES)


def audit_trajectory(trajectory):
    """new rule: layered audit, return the issue list"""
    issues, seen_calls = [], []
    for kind, tool, detail in trajectory:
        if kind != "tool_call":
            continue
        call = (tool, detail)
        if call in seen_calls:
            issues.append(f"trajectory issue: duplicate call {tool}({detail})")
        seen_calls.append(call)
        if tool == "save_learner_profile":
            issues.append(f"side effect: profile write {detail}, check whether it was needed")
    return issues


def tool_call_count(trajectory):
    return sum(1 for step in trajectory if step[0] == "tool_call")


def main():
    print(f"task: {TASK}")
    for name, trajectory in [("traj_ok    ", traj_ok), ("traj_sloppy", traj_sloppy)]:
        grade = "pass" if result_only_grade(trajectory) else "fail"
        issues = audit_trajectory(trajectory)
        print(f"{name}: final-answer check = {grade}; tool calls = {tool_call_count(trajectory)};")
        for issue in issues:
            print(f"    - {issue}")
        if not issues:
            print("    - trajectory audit: 0 issues")


if __name__ == "__main__":
    main()
\`\`\`

The final answers are word-for-word identical, and \`result_only_grade\` passes both. \`traj_sloppy\` performs one duplicate search, reads a profile the task does not require, and writes a learning record without confirming understanding; none of this appears in the final answer, so the old rule cannot observe it. \`audit_trajectory\` returns an issue list containing the duplicate call and the profile write, showing that the same answer can receive different verdicts under different audit positions.

Layered evaluation is easily mistaken for full automation. Scoring all four layers automatically is expensive and noisy; a common cadence starts with manual spot checks on a small set and automates gradually. A clean trajectory does not imply task success: a run may be elegant yet fabricate a conclusion absent from the material; the trajectory layer stays green and the task layer should still fail. Open-ended results also have limits; besides acceptable equivalents, the evaluation must state forbidden zones, no fabrication, no leakage, and no overreach, and these constraints often matter more than equivalence. The side-effect checklist must be maintained with the tool set: every new tool adds its own checks.

Expanding the evaluation object also imposes recording and cost constraints. When trajectories are incomplete, attribution remains conjecture; tool version changes make historical trajectories hard to reproduce. An evaluation system must trade recording granularity, privacy, and storage cost while preserving replay of key events. Correctness is only the passing line, and an assistant that answers correctly while modifying the profile should be recorded as a failure.

## Key points

- Agent evaluation covers the trajectory, the final result, and side effects, which together form the record of a run.
- Open-ended results, the importance of process, and visible side effects are the three structural differences from single-output evaluation.
- Failures can be traced through model, prompt, tool, memory, and orchestration layers; evaluation is organized at single-step, trajectory, task, and system layers.
- Comparing only final answers misses detours, cumulative errors, and unauthorized writes, which trajectory records and side-effect checklists must cover separately.
- Layered evaluation combines manual and automatic signals; the task layer is the acceptance line, while trajectory and single-step metrics locate and warn.
`;export{e as default};