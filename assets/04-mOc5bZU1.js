var e=`---
title: Plan-and-Execute: explicit planning and task decomposition
date: 2026-09-03
category: ai-basics
summary: Analyzes plan-and-execute's separation of planning and execution, the task conditions it suits, its implementation variants, and the cost and flexibility trade-offs against ReAct.
tags: [ai-agent, planning-reasoning, plan-execute]
keywords: [plan-and-execute, task decomposition, replanning, parallel subtasks, LLMCompiler]
draft: false
---

Final revision plans, course research reports, and end-of-term summaries share a structure: their steps can be enumerated before work begins. Material is gathered, an outline is drafted, content is written, and the result is proofread, usually in a stable order. ReAct decides at every step in such tasks, paying for a complete inference around each tool action; checking the scores of forty students costs forty full inferences. Each turn also sees only the current subproblem, which weakens global visibility and makes detours more likely.

Plan-and-Execute (P&E) separates planning from execution. A planner produces a complete step list, an executor works through the items, and results can return to the planner to decide whether to continue, revise, or conclude. This division changes when decisions are made and alters cost structure, auditability, and failure handling.

## Separation of planning and execution

In P&E, the planner decomposes the goal into an explicit, ordered plan and the executor completes each item. LangChain described this approach as an engineering pattern in a 2023 technical article. The decisive difference from ReAct is decision timing: ReAct chooses the next action at each step and leaves the plan scattered across Thoughts, while P&E concentrates thinking in one inspectable plan and execution claims one step at a time.

Task decomposition is the core operation. It converts a goal into ordered steps and exposes their dependencies. For a final-exam SQL revision plan, a planner might output: read the chapter map, aggregate weak topics, generate revision cards, and assemble a document with a time budget. The output of one step becomes the input of the next. Once dependencies are explicit, execution can be scheduled in parallel or re-run locally.

## Returns and preconditions of planning first

P&E returns three benefits. A single global plan can reduce omissions, in line with the whole-problem reasoning used in chain-of-thought prompting. Executor steps are narrow and can be delegated to a smaller, cheaper model, while the large model appears only during planning and final assembly. The plan is visible and revisable, and a failure can be traced to a step, separating a planning error from an execution error.

These benefits depend on task structure. Pre-decomposability, foreknowledge of dependencies, the rate of mid-run change, and the number of steps determine whether planning first pays off:

| Test | Leans ReAct | Leans P&E |
|---|---|---|
| Can the task be decomposed up front | No: outcome unknown, decided while exploring (debugging an unreproduced bug) | Yes: steps enumerate in advance (report = gather + outline + draft + proofread) |
| Are dependencies known in advance | They surface during execution | Mostly fixed, only locally uncertain |
| How often does the direction change | Often: the environment moves (live prices, open-ended Q&A) | Rarely: stable sources (course notes, local files) |
| Step count and unit price | Few (1–3): the plan itself is waste | Many (5+): planning cost amortises |

When outcomes are unknown, dependencies surface only during execution, direction changes frequently, or the task has one to three steps, planning overhead is hard to amortise and direct execution is preferable. At five or more steps, with stable information sources and largely fixed dependencies, a single planning pass is more likely to be recovered through later execution.

## Comparison with ReAct

| Dimension | ReAct | Plan-and-Execute |
|---|---|---|
| Decision timing | Decide while acting, at every step | Plan globally, then execute item by item |
| Global view | Weak: plans one step ahead, wanders | Strong: the plan covers the task, fewer omissions |
| Per-step cost | One full inference per action, expensive | Execution reuses context and can use a light model, cheaper |
| Flexibility | High: observations redirect the next step | Low: new mid-run information can be ignored by the plan |
| Staleness risk | Low: nothing was ever fixed | High: the environment changes, the plan does not, so replan |
| Auditability | Trace is visible, intent is scattered | The plan is the blueprint, errors map to steps |

The two modes are not mutually exclusive. A common composition runs ReAct inside the P&E executor: the plan supplies the overall structure, execution keeps room for local decisions, and cases outside the plan are handled by the inner loop. A long ReAct run can likewise emit a phase plan at intervals. Composition increases control-flow complexity and blurs the audit boundary supplied by the plan, so mode selection should account for both task structure and the required level of control.

## Minimal implementation and execution flow

The minimal version has four stages. One model call produces a numbered plan. The loop passes the current step and completed context to the executor. The executor runs an embedded ReAct loop of at most three actions to finish the step. A failed step returns its reason to the planner and triggers a revision; after all steps succeed, a summary call produces the final answer.

The implementation below reuses the tool registry from react_multi.py in chapter 03.

\`\`\`python
"""plan_execute_demo.py — minimal plan-and-execute: plan -> execute -> revise on failure.
Reuses the tool table from react_multi.py (read_scores / calc); keep that file alongside."""
import re
from openai import OpenAI
from react_multi import TOOLS        # tool registry; importing it does not run its main

client = OpenAI()                    # reads OPENAI_API_KEY; add base_url=... for self-hosted
MODEL = "gpt-4o-mini"                # replace with the model you deployed

PLANNER_SYSTEM = ("You are a planner. Break the user's task into 3 to 5 steps, one per line, "
                  "output only a numbered list and nothing else.")
EXEC_SYSTEM = """You are an executor. Finish the current step in ReAct format:
Thought: reasoning
Action: read_scores["path"] or calc["expression"]
When the step is complete output: Done: step result
Observation is injected by the system; never invent one."""

def complete(messages: list) -> str:
    """One OpenAI-compatible call, returning text."""
    reply = client.chat.completions.create(
        model=MODEL, temperature=0, messages=messages)
    return reply.choices[0].message.content or ""

def plan(task: str) -> list:
    """Planner: one call produces a numbered plan, parsed into a step list."""
    text = complete([{"role": "system", "content": PLANNER_SYSTEM},
                     {"role": "user", "content": task}])
    return re.findall(r"^\\d+\\.\\s*(.+)$", text, re.M)

def run_step(step: str, max_actions: int = 3) -> str:
    """Executor: a miniature ReAct loop inside one step."""
    messages = [{"role": "system", "content": EXEC_SYSTEM},
                {"role": "user", "content": step}]
    for _ in range(max_actions):
        text = complete(messages)
        if "Done:" in text:
            return text.split("Done:", 1)[1].strip()
        m = re.search(r'Action:\\s*(\\w+)\\[["\\']([^"\\']+)["\\']\\]', text)
        if not m:
            return "failed: could not parse Action"
        try:
            obs = TOOLS[m.group(1)](m.group(2))
        except Exception as exc:     # tool errors and missing files both fail the step
            obs = f"failed: tool error: {exc}"
        messages += [{"role": "assistant", "content": text},
                     {"role": "user", "content": f"Observation: {obs}"}]
    return "failed: too many actions in this step"

def main():
    task = ("Read data/scores.json, find the students whose two quizzes are both below 60, "
            "and compute their average across the two quizzes.")
    results, note = [], ""
    for attempt in range(2):         # at most two rounds: any failure -> revise and rerun
        results = []                 # a revised plan runs from the start, without stale results
        steps = plan(task + note)
        print("== plan ==\\n" + "\\n".join(steps))
        for idx, step in enumerate(steps, 1):
            print(f"== step {idx}: {step}")
            out = run_step(step)
            print(f"result: {out[:200]}")
            if out.startswith("failed"):
                note = f"\\nNote: step {idx} failed ({out}). Revise the plan to finish the task."
                break
            results.append(out)
        else:                        # every step succeeded this round
            break
    final = complete([{"role": "system", "content": "You are a teaching assistant. Merge the step results into a final answer."},
                      {"role": "user", "content": "\\n".join(f"{i}. {r}"
                                                     for i, r in enumerate(results, 1))}])
    print(f"\\n== final answer ==\\n{final}")

if __name__ == "__main__":
    main()
\`\`\`

Two details matter in the code. Inside a step, the executor maintains its own Thought, Action, Observation loop and limits it with max_actions so that a single step cannot expand indefinitely. At the start of each attempt, main clears the result list, so a revised plan runs as a complete set of steps instead of mixing results from the previous attempt into the final summary.

## Variants and parallel execution

Three variants let a plan adapt to execution results:

| Variant | Approach | Problem addressed | Representative |
|---|---|---|---|
| Replanning | Return results to the planner after each step or every few steps; continue, revise, or finish | Stale plans and mismatches between execution and assumptions | LangGraph P&E: hand state back to the planner after each step |
| Nested subtasks | Decompose within a step, or embed ReAct or P&E (hierarchical planning) | A step is still too coarse and needs local discretion | The code above: an executor with a miniature ReAct loop |
| Parallel subtasks | The planner emits a dependency DAG; a scheduler dispatches ready nodes | Sequential ReAct is slow and independent queries queue | LLMCompiler (ICML 2024) |

LLMCompiler represents the parallel route. Its planner generates a task graph whose nodes are tool calls and whose edges are dependencies. A Task Fetching Unit dispatches nodes once dependencies are satisfied, executors run them in parallel, and a Joiner aggregates results or triggers replanning. The paper reports up to 3.7× lower latency, up to 6.7× lower cost, and about 9% higher accuracy relative to ReAct, at the cost that planning itself cannot be parallelised. The related ReWOO method references earlier outputs through variables such as \`#E1\`, reducing full write-back of intermediate observations.

These variants follow one pattern: a plan is a fixed cost, and its return grows with the number of steps and the clarity of their dependencies. With few steps or chaotic dependencies, ReAct's direct execution is more stable.

## Failure modes and limits

| Symptom | Cause | Response |
|---|---|---|
| The plan references files or resources that do not exist | Plan hallucination: the planner invents resources | The executor validates tools and arguments; the failure returns to the planner and triggers a revision |
| Execution drifts from the plan | Stale or rigid plan: the executor follows only the step text | Check key assumptions at each step, embed ReAct in a step, and replan periodically |
| Decomposition is too fine or too coarse | Granularity is not aligned with deliverables | Aim for three to eight steps, each mapped to a deliverable |
| A simple task waits for a complete plan | First-decision latency | Use ReAct for tasks of three steps or fewer, or tasks that cannot be decomposed up front |
| A long plan exhausts the context | Plan and trajectory both occupy the window | Store the plan on disk or in a vector store and keep only the current step in context |

These limits indicate that P&E depends on predictable task structure. Replanning corrects local deviations; when new information repeatedly invalidates later steps, frequent replanning costs more than direct ReAct. Step granularity should follow deliverable results rather than individual tool actions.

## Key points

- Plan-and-Execute decomposes a task into an explicit plan, executes it item by item, and allows revision based on results.
- The pattern suits tasks with enumerable steps, largely fixed dependencies, and a substantial step count; exploratory tasks favour ReAct.
- Narrow executor steps can use cheaper models, and the plan makes failures traceable to a step.
- Replanning, nested subtasks, and parallel subtasks are the three common variants; LLMCompiler uses DAG scheduling for parallelism.
- A plan is a fixed cost; with few steps or chaotic dependencies, its returns do not cover first-decision latency and rigidity.
`;export{e as default};