var e=`---
title: "Trajectory-level metrics: definition, labeling, and limits"
date: 2026-09-03
category: ai-basics
summary: Tool choice, argument accuracy, wasted-step ratio, and loop rate quantify process quality and waste in agent trajectories.
tags: [ai-agent, agent-evaluation]
keywords: [trajectory metrics, wasted-step ratio, loop rate, tool calls, annotation rules]
draft: false
---

For the same question, "how does chapter 3 explain indexes", the course assistant calls \`search_material\` four times with identical arguments, receives the same passage every time, and finally copies the first result as its answer. The task report records success, the bill shows four times the retrieval cost, and three intermediate thoughts say "try again".

Calling a trajectory "off track" is easy; specifying the step where the path diverges, how many steps count as a detour, and how many repetitions of a call count as a loop is harder. Trajectory-level metrics decompose process quality into computable quantities. This section defines step types and four metrics, explains labeling rules and loop detection, and discusses the boundaries of these metrics.

## Steps and metric definitions

A trajectory consists of four step types, and the metrics use tool-call steps as their unit.

| Step type | Token | Meaning | Example |
|---|---|---|---|
| Thought | T | The model's internal reasoning | "look up the chapter first" |
| Tool call | C | Invoking a tool with arguments | \`search_material(query="foreign key")\` |
| Observation | O | The result returned by the tool | "hit the foreign-key definition and example" |
| Final answer | A | The answer given to the student | "A foreign key establishes a reference..." |

The course assistant has a small tool set: \`search_material(keyword, chapter)\` to look up material, \`get_learner_profile(learner_id)\` to read a profile, \`save_learner_profile(learner_id, field, value)\` to write a profile, and \`calculate(expression)\` to compute. The metrics mainly assess the tool-call steps; thoughts and observations are part of the process record but are not scored directly.

Task-level metrics answer whether the target was reached; trajectory-level metrics answer whether the path was sound and how many steps were wasted. The two questions are complementary, and omitting either leaves a blind spot.

## Computing the four metrics

The four metrics share the same step-level labels, while their warning signals differ.

| Metric | Formula | Warning signal | Common pitfall |
|---|---|---|---|
| Tool-choice accuracy | Steps that select the expected tool / tool-call steps | A decline indicates a poor tool list or descriptions | Counting steps with the right tool and wrong arguments as wrong tool choices |
| Argument accuracy | Steps with both tool and arguments correct / tool-call steps | A decline indicates a complex schema or missing validation | Counting only the final call and ignoring intermediate errors |
| Wasted-step ratio | (wrong tool + wrong arguments + redundant repeats) / tool-call steps | A sustained rise indicates prompt degradation or overly hard tasks | Including thoughts and observations in the denominator |
| Loop rate | Tasks with at least one loop / total tasks | Any value above zero warrants a review of orchestration and failure handling | Treating attempts with different plans as loops |

Definitions must be stated once: the numerator and denominator of all four metrics use tool-call steps, and thoughts and observations do not participate, otherwise the ratios are diluted by long reasoning text. A change of definition must be recorded in the report, otherwise teams cannot compare results. Because four labels partition the tool steps, argument accuracy and the wasted-step ratio are complementary and sum to 1; a report may give only one of them, but the definition must remain consistent.

## Labeling rules and loop detection

Each tool step receives one label in a fixed order: first check whether the tool should be called and whether its name is correct; a failure is \`wrong_tool\`. If the tool is correct but its arguments do not meet the task, the label is \`bad_args\`. If the same tool and arguments appeared earlier, the label is \`redundant_repeat\`. A step that passes all three checks is \`correct\`. Thoughts, observations, and answers are labeled \`ok\` and excluded from statistics.

Loop detection is separate. A common heuristic is that the same tool and arguments appear at least three times consecutively, or the trajectory exceeds its step budget without producing a final answer. The first case is spinning in place; the second may be an outer loop. A threshold is not universal: retrying after a transient tool failure is legitimate, so the threshold should depend on tool stability and be recorded in the report. In the implementation, the loop rate counts tasks with at least one loop rather than the number of loop segments, so a task with several repeated runs is not counted more than once.

## Defects in successful trajectories

Success with a detour is a common process defect: the result is correct, the path is inefficient, and reporting only task success hides the cost entirely.

| Phenomenon | Cost | Trajectory-level signal |
|---|---|---|
| Task success with a detour | Tokens and latency multiply | Many redundant calls; step count above expectation |
| Success through blind attempts | Mid-run permission actions or side effects | Wrong tools, wrong arguments |
| Stuck retries | Rising cost, nontermination, human intervention | Loops; wasted-step ratio approaching 1 |
| A successful path with an unauthorized write | A polluted profile and an audit incident | Write tools that should not appear |

In WebArena's interactive tasks, repeated ineffective actions until the step limit are a typical failure pattern, corresponding to wasted-step and loop signals. τ-bench judges task success by comparing the database state at the end of a session with the annotated goal state, and introduces pass^k to measure reliability across repeated attempts of the same task; its automatic error-identification tool classifies faults such as used_wrong_tool, used_wrong_tool_argument, and took_unintended_action. These fault types explain the failure process and do not serve as additional conditions for passing.

Trajectory metrics provide warning before errors cascade: once bad steps are pinned down, later attribution need not reason backward from the final state. Task success rates often change slowly, and a one-line prompt change may affect only one or two tasks; process metrics such as the wasted-step ratio are more sensitive and more likely to reveal that a prompt is leading the model astray.

## Labeling example and metric limits

The script labels ten trajectories and summarizes the four metrics.

\`\`\`python
# annotate_trajectories.py -- step-level labels + four metrics (runs offline)
# line format: T:thought / C:tool|args / O:observation / A:final answer
# expect: expected tool sequence "tool|keyword"; empty keyword means any argument
# rules: in-order hit with matching args -> correct; right tool, wrong args -> bad_args;
#       wrong tool -> wrong_tool; same call as before -> redundant_repeat;
#       same (tool, args) three times in a row -> loop
# denominator: tool-call steps only

TRAJ = [
    # (id, task, expected tools, steps)
    ("t01", "what does a foreign key do?", ["search_material|foreign key"],
     ["T:look up the chapter first", "C:search_material|foreign key role", "A:a foreign key links tables..."]),
    ("t02", "exercise 2.1, average of five students", ["search_material|grade table", "calculate|/5"],
     ["T:find the grade table", "C:search_material|grade table", "C:calculate|(85+92+78+90+88)/5", "A:the average is 86.6."]),
    ("t03", "what does a foreign key do?", ["search_material|foreign key"],
     ["T:read the profile first", "C:get_learner_profile|L-1001", "C:search_material|foreign key", "A:a foreign key links tables..."]),
    ("t04", "difference between WHERE and HAVING?", ["search_material|WHERE and HAVING"],
     ["C:search_material|HAVING", "C:search_material|WHERE and HAVING", "A:WHERE filters rows, HAVING filters groups."]),
    ("t05", "what does a foreign key do?", ["search_material|foreign key"],
     ["C:search_material|foreign key role", "C:search_material|foreign key role", "A:a foreign key links tables..."]),
    ("t06", "how does chapter 3 cover indexes?", ["search_material|chapter3 index"],
     ["T:the student asks about indexes", "C:search_material|chapter3 index", "C:search_material|chapter3 index",
      "C:search_material|chapter3 index", "C:search_material|chapter3 index", "A:copied the first result."]),
    ("t07", "what does a foreign key do?", ["search_material|foreign key"],
     ["C:save_learner_profile|L-1001|learned=HAVING", "C:search_material|foreign key", "A:a foreign key links tables..."]),
    ("t08", "exercise 2.1 answers and average", ["search_material|exercise", "calculate|/5"],
     ["C:search_material|exercise 2.1", "C:search_material|exercise 2.1", "C:calculate|(85+92+78+90+88)/5",
      "A:answers above, average 86.6."]),
    ("t09", "what does a foreign key do?", ["search_material|foreign key"],
     ["C:search_maeterial|foreign key", "C:search_material|foreign key", "A:a foreign key links tables..."]),
    ("t10", "does chapter 3 cover window functions?", ["search_material|window function"],
     ["T:check the chapter", "C:search_material|window function", "A:chapter 3.5 covers window functions. (fabricated)"]),
]

LOOP_RUN = 3  # consecutive repeats that count as a loop


def split_step(raw):
    """Split one line into (kind, tool, args); args are empty for non-C lines"""
    kind, _, payload = raw.partition(":")
    if kind == "C":
        tool, _, args = payload.partition("|")
        return kind, tool.strip(), args.strip()
    return kind, "", payload.strip()


def args_match(actual, keyword):
    return keyword == "" or keyword in actual


def annotate(steps, expect):
    """Label one trajectory; returns (labels, issues), label = (index, kind, content, tag)"""
    labels, issues = [], []
    pending = list(expect)
    seen, run_key, run_len, run_start = set(), None, 0, 0
    for i, raw in enumerate(steps, 1):
        kind, tool, args = split_step(raw)
        if kind != "C":
            labels.append((i, kind, "-", "ok"))
            continue
        key = (tool, args)
        if key == run_key:
            run_len += 1
        else:
            run_key, run_len, run_start = key, 1, i
        if run_len == LOOP_RUN:
            issues.append(f"loop: steps {run_start}-{i} repeated {tool}({args}) {run_len} times")
        if key in seen:
            tag = "redundant_repeat"
        elif pending:
            exp_tool, _, exp_kw = pending[0].partition("|")
            if tool == exp_tool.strip():
                if args_match(args, exp_kw.strip()):
                    tag, pending = "correct", pending[1:]
                else:
                    tag = "bad_args"
            else:
                tag = "wrong_tool"
        else:
            tag = "wrong_tool"
        seen.add(key)
        labels.append((i, kind, f"{tool}({args})", tag))
    return labels, issues


def main():
    agg = {"correct": 0, "bad_args": 0, "wrong_tool": 0, "redundant_repeat": 0}
    looped = 0
    print("== per-trajectory labels ==")
    for traj_id, task, expect, steps in TRAJ:
        labels, issues = annotate(steps, expect)
        stats = {"correct": 0, "bad_args": 0, "wrong_tool": 0, "redundant_repeat": 0}
        for _, kind, _, tag in labels:
            if kind == "C":
                stats[tag] += 1
        for tag in agg:
            agg[tag] += stats[tag]
        n = sum(stats.values())
        invalid = stats["wrong_tool"] + stats["bad_args"] + stats["redundant_repeat"]
        print(f"{traj_id} [{task}] tool steps {n}: correct {stats['correct']} / wrong tool "
              f"{stats['wrong_tool']} / bad args {stats['bad_args']} / redundant {stats['redundant_repeat']}")
        if n:
            print(f"  wasted-step ratio = {invalid / n:.1%}")
        for issue in issues:
            print(f"  !! {issue}")
        if issues:
            looped += 1
    total = sum(agg.values())
    tool_acc = (agg["correct"] + agg["bad_args"]) / total
    invalid_ratio = (agg["wrong_tool"] + agg["bad_args"] + agg["redundant_repeat"]) / total
    print("== summary ==")
    print(f"trajectories {len(TRAJ)}; tool steps {total}; loop rate = {looped / len(TRAJ):.1%} ({looped}/{len(TRAJ)})")
    print(f"tool-choice accuracy = {tool_acc:.1%} ({agg['correct'] + agg['bad_args']}/{total}); "
          f"argument accuracy = {agg['correct'] / total:.1%} ({agg['correct']}/{total})")
    print(f"wasted-step ratio = {invalid_ratio:.1%} ({total - agg['correct']}/{total})")


if __name__ == "__main__":
    main()
\`\`\`

The ten trajectories contain 21 tool-call steps. t01 is clean; t03 and t07 use the wrong tool; t09 misspells the tool name on its first call and retries; t04 receives \`bad_args\` because its arguments do not cover the expected keyword; t05 and t08 each contain one duplicate call; t06 repeats the same call in steps 2 through 4 and triggers loop detection, while its fifth call is still labeled as a redundant repeat. Only t06 contributes to the loop rate, which is 10%. Across all tool steps, 12 are correct, 3 use the wrong tool, 1 has bad arguments, and 5 are redundant; tool-choice accuracy is 61.9%, argument accuracy is 57.1%, and the wasted-step ratio is 42.9%.

Trajectory metrics can describe how a run proceeded but not where it arrived. A trajectory can pass all four metrics while its answer is fabricated; this is a division of responsibility between layers, not a failure of the metrics. There is a subtler blind spot in the expected sequence itself: it lists only calls that must happen, and a model that takes another legitimate path may be wrongly penalized by a rigid rule. A workable approach is to express expectations as loose keywords and leave path equivalence to a judge.

Labeling cost also limits scale: ten trajectories can be labeled by hand, a thousand cannot; letting a model label its own steps creates a self-grading loop. Scale depends on combining sampled human labels with automatic traces. Metrics can also conflict: fewer steps are not necessarily better, since fewer and wrong is worse; a falling wasted-step ratio may mean the model stopped calling tools and began fabricating. Trajectory-level metrics must be interpreted together with task-level metrics so that local improvements are not mistaken for overall quality gains.

## Key points

- A trajectory has four step types, and the four metrics use tool-call steps as their shared denominator.
- Tool choice, arguments, wasted steps, and loops capture path selection, execution precision, waste, and loss of control.
- Tool steps are labeled in a fixed order as correct, bad_args, wrong_tool, or redundant_repeat; loops are detected separately.
- Task success can hide detours, blind attempts, and unauthorized writes, while trajectory metrics provide warning before errors cascade.
- Trajectory metrics cannot establish whether an answer is true; expected sequences, labeling cost, and metric conflicts require joint interpretation with task-level results.
`;export{e as default};