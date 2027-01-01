var e=`---
title: Planning in agent systems: task decomposition and external observation
date: 2026-09-03
category: ai-basics
summary: Why complex tasks cannot be completed in one pass, how planning decomposes goals into dependent steps, and when planning costs more than it returns.
tags: [ai-agent, planning-reasoning]
keywords: [planning, task decomposition, external observation, agent loop, over-engineering]
draft: false
---

Counting the misconceptions in twenty assignments, ranking them by error rate, and producing a remedial exercise for every student is a routine task for a teaching assistant agent. Given to an agent that only supports question-in, answer-out, the response will often look complete: a ranking, some recommendations, and a confident tone. The numbers behind it, however, were never read from any external source; they are a recombination of phrases commonly associated with the word "count." Longer prompts or stronger wording cannot remove them: the required information is in neither the model parameters nor the context.

The gap is what planning addresses. Planning requires establishing, before the final answer is generated, which external data the task needs, how that data becomes the input to later steps, and which steps depend on which other steps. This section covers the definition of planning, the mechanisms that prevent one-pass completion, its costs and conditions, and the position of chain-of-thought (CoT), ReAct, and Plan-and-Execute in the module.

## The definition and structure of planning

Planning is the process of decomposing a goal into subgoals, realizing each subgoal as an ordered sequence of steps, and marking the dependencies among those steps, either before execution or during it. For an agent, a plan specifies which model generation or tool call carries each phase and which consumer receives each step's output. Each step should fit within one model generation or one tool call. A context window can hold the input needed for one generation; it cannot hold the intermediate state of an entire multi-step task.

Planning is easily confused with reasoning. Reasoning makes a judgment within a single step, such as how to solve a particular problem; planning organizes information flow across steps, such as which step runs first and which step consumes another's output. Reasoning affects the accuracy of one step, while planning affects whether the steps connect with the right inputs. The internal reasoning of a single step is covered in the second article of the module.

The decomposition of "grade the midterm and write personalised feedback for every student" yields two kinds of information: subgoal dependencies and the step sequence that makes them executable:

\`\`\`text
goal: grade the midterm, write personalised feedback per student
 ├─ subgoal 1  fetch submissions and answer key   ← outside observation: read files first
 ├─ subgoal 2  score each submission              ← depends on 1
 ├─ subgoal 3  aggregate class-wide weak spots    ← depends on 2
 └─ subgoal 4  compose personalised feedback      ← depends on 2 and 3
step sequence: read_file(submissions) → score_each → summarize_gaps → compose_feedback
\`\`\`

The output of \`read_file\` is the input to \`score_each\`; \`summarize_gaps\` requires the full set of scores; \`compose_feedback\` depends on both the individual scores and the aggregated weaknesses. 

Planning occupies the decision stage in the agent loop. In early implementations it was a single Thought emitted each round; as tasks grew longer, it became a separate plan produced in advance and revised against observations.

## The limits of a single generation

One model generation derives a final answer directly from the current context. Each additional "first this, then that" layer adds a chance for error, and an error in an early step propagates because later steps build on the wrong input; the final output provides no record of where the deviation occurred. In the teaching assistant task above, the model must perform counting, ranking, question selection, and question generation at once. A single misremembered score corrupts the ranking and the remedial exercises, and the answer contains no intermediate record for verification.

The more fundamental limit is the source of the data. For many steps the input is neither in the model's weights nor in the user's question; it resides in an external environment such as a grade file or a submission system. Without reading the gradebook, the model cannot compute the average and can only produce a plausible number from its priors; the result returned by a tool call is an observation. A central responsibility of planning is therefore to place data acquisition before computation on that data and to make each later step take its input from the previous observation. Observations travel through code, not through model memory.

A single generation cannot perform this ordering. Within one generation the model cannot read a file, wait for the result, and continue from it; the loop between calls must be assembled by the surrounding code, with each tool return written into the context. The basic form of a multi-step task is consequently multiple model generations or tool calls plus explicit value passing between steps. CoT expands reasoning within a single generation, ReAct interleaves each round of reasoning with tool calls, and Plan-and-Execute separates planning from execution; they differ in the granularity of the loop and its organization.

## Task shapes and the conditions for planning

By the number of calls required, the presence of intermediate decisions, and the effect of failure, tasks fall into three shapes:

| Shape | Calls needed | Mid-course decisions | Cost of failure | Typical TA task |
|---|---|---|---|---|
| Single-shot answer | 1 generation | none | ask again | "What is a foreign key?" |
| Simple tool call | 1 generation + 1 tool | none | a wrong tool produces a wrong answer | "When is the chapter 3 homework due?" |
| Multi-step plan and execute | N generations or calls | possible at every step | one bad step poisons the rest | "Compute the error rate and build a remediation plan" |

The single-shot shape answers the question the user asked. The planning shape takes on the task the user handed over: the agent must decide which operations exist and in what order they run. In code the difference is between one \`chat.completions.create\` call and an executor with state, a loop, and a dictionary of intermediate values.

Three questions decide whether planning is warranted: can the task finish within a single model call; does it need at most one tool, with no decision that depends on the tool's result; and is all required information already in the context. If all three answers are yes, planning brings no benefit. Concept explanations, factual questions, and short code snippets fall into this class; generating a plan for them adds latency, token cost, and parsing surface. Only when at least one answer is no should a planning structure be evaluated. Needing a tool is not by itself a reason to plan; the determining factor is whether an intermediate decision depends on an observation.

This module's three forms differ in organization:

| Article | Form | Calls tools | Organization |
|---|---|---|---|
| 02 | Chain-of-Thought | no | intermediate reasoning expanded within one generation |
| 03 | ReAct | yes | round-by-round reasoning interleaved with tool calls |
| 04 | Plan-and-Execute | yes | an overall plan followed by item-by-item execution |

The forms are not mutually exclusive: CoT can serve as single-step reasoning inside ReAct, and ReAct can serve during the execution stage of a plan.

## The costs of planning and engineering principles

Planning costs are concentrated in four areas:

| Cost | What it means | TA example |
|---|---|---|
| Time and tokens | one round trip per step; latency and spend grow with the step count | a three-step task is roughly three calls, not one |
| More failure points | N steps means N chances to fail; one bad step can affect the whole result | reading the wrong file corrupts statistics and feedback alike |
| Harder evaluation | intermediate steps must be graded, not only the final answer | does "right order, wrong statistical definition" count as a pass? |
| Maintenance | loops, parsing, stop conditions, and value passing are code the developer owns | more steps means handling tool errors and retries |

Several situations argue against planning. When the user needs a fast answer and correctness is not critical, the latency of multiple round trips is unacceptable. When a task cannot be decomposed in advance and reveals itself only through execution, a fixed plan restricts the action space; step-by-step decision making or a plan with revision conditions fits better. When planning costs more than the task returns — for example, a five-step plan for a question answerable in one sentence — the structure is over-engineering.

The general engineering rule is to begin with the simplest form and use evaluation data to decide whether more complexity is justified: start with a single-shot answer and measure it; add one tool when it falls short; introduce planning only when both remain insufficient. Every added structure brings failure points and maintenance cost, so complexity earns its place only when evaluation shows the simpler form falls short.

Plans fail in recognizable ways:

| Symptom | Cause | Treatment |
|---|---|---|
| The plan looks complete, but the first step lacks data | decomposition omitted the subgoal that fetches external data | return to the decomposition graph and check the input source of every subgoal |
| Values are mixed up between steps and later steps use stale data | observations are neither named nor passed explicitly | name every step's output and read arguments only from the observation dictionary |
| The plan is fixed, but the task changes mid-run | the task cannot be decomposed in advance | switch to step-by-step decisions or add revision conditions to the plan |
| The need for planning cannot be determined | no evidence | evaluate each cost item and record the result in the experiment report |

## Comparing single-pass and planned execution

The example below routes the same task through two paths. Path A generates once without tools; path B executes (output name, tool, dependencies) tuples, reading each step's arguments from an observation dictionary. It needs no external API and runs as written:

\`\`\`python
"""plan_demo.py — TA "midterm analysis": no plan vs plan."""
import json

def fetch_answers():
    """Tool 1: read grades. Outside observations only arrive through tools."""
    raw = '[{"name": "Zhang", "score": 88}, {"name": "Li", "score": 91}, {"name": "Wang", "score": 73}]'
    return json.loads(raw)      # in production: read a file or query a database

def compute_stats(answers):
    """Tool 2: average and lowest scorer; depends on the previous observation."""
    avg = sum(item["score"] for item in answers) / len(answers)
    lowest = min(answers, key=lambda item: item["score"])
    return {"avg": round(avg, 1), "lowest": lowest["name"]}

def build_report(stats):
    """Tool 3: build the remediation note; every input came from observation."""
    return "Class average %s; lowest scorer %s, needs practice on the matching chapter." % (
        stats["avg"], stats["lowest"])

TOOLS = {"fetch_answers": fetch_answers,
         "compute_stats": compute_stats,
         "build_report": build_report}

def one_shot(task):
    """Path A: no plan. One generation, no tools."""
    print("[A] tool calls = 0 (a real version calls chat.completions.create once)")
    return "Report: class average ? and lowest scorer ? ... (no grades were ever read)"

def planned_run(task):
    """Path B: plan. Run (output, tool, deps) in order; each step consumes the last observation."""
    plan = [
        ("answers", "fetch_answers", []),        # subgoal 1: fetch, no dependencies
        ("stats", "compute_stats", ["answers"]), # subgoal 2: depends on answers
        ("report", "build_report", ["stats"]),   # subgoal 3: depends on stats
    ]
    obs = {}
    for idx, (name, tool, deps) in enumerate(plan, 1):
        args = [obs[key] for key in deps]        # arguments come from observations, not memory
        obs[name] = TOOLS[tool](*args)
        print("[B] step %d %s -> %s" % (idx, tool, str(obs[name])[:40]))
    return {"steps": len(plan), "report": obs["report"]}

if __name__ == "__main__":
    task = "Analyse the midterm: class average, lowest scorer, remediation note."
    print(one_shot(task))
    result = planned_run(task)
    print("planned path: steps = %d, report = %s" % (result["steps"], result["report"]))
\`\`\`

Path A's \`one_shot\` contains no tool call and no intermediate observation, so every number in its report comes from the model's prior. It reproduces the characteristic failure of a multi-step task without planning: output that may look complete while lacking any verifiable data. Path B's \`planned_run\` encodes the three subgoals as a list of \`(output name, tool, dependencies)\` tuples; at execution time it reads dependencies from \`obs\`, passes them as arguments, and stores each return value in the dictionary. The dependencies are enforced by the data structure, so a later step cannot implicitly reference a result that was never produced.

Replacing \`fetch_answers\`, \`compute_stats\`, and \`build_report\` with real model calls yields the reasoning-capable planner discussed in later chapters. Explicit observation passing should remain: the model decides which tool to call and with which arguments, while the execution layer writes the result back. Whether to decompose, and how finely, is a decision for evaluation data rather than for the appearance of the task.

## Key points

- Planning decomposes a goal into subgoals and ordered steps with explicit dependencies; each step should fit within one model generation or one tool call.
- Complex tasks cannot be completed in one pass because errors accumulate across steps and intermediate inputs must come from external observations.
- When a task fits in one model call, needs at most one tool with no intermediate decision, and has all required information in context, planning is unnecessary.
- Planning costs latency, tokens, additional failure points, evaluation effort, and maintenance; start with the simplest form and add complexity only when evaluation shows it is insufficient.
`;export{e as default};