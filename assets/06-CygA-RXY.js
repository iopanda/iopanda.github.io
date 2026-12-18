var e=`---
title: Multi-agent failure modes and selection: a three-question checklist and launch guardrails
date: 2026-09-03
category: ai-basics
summary: Four failure modes, the MAST evidence, a three-question selection checklist, and the guardrails required before launch.
tags: [ai-agent, multi-agent]
keywords: [multi-agent failure modes, MAST, error cascade, context contamination, multi-agent selection, guardrails]
draft: false
---

Multi-agent failures often arrive without a crash. An orchestrator dispatches to three workers; every node reports success, and the final answer is fluent and complete. The log shows that retrieval returned a false fact, the calculation stage treated it as a premise, and the writing stage polished the wording until the conclusion sounded credible.

Multi-agent failures often take the form of coordination failures. Each local step passes its check, while errors move between steps, accumulate, and reach the user in a complete and confident package. Recognizing these failure modes is a precondition for selection and guardrail design.

## Four failure modes

**Cascading errors** occur when an error passes down the chain and compounds. With 95% reliability per step, three sequential steps succeed end to end only 0.95³ of the time, about 86%; the chapter 02 orchestrator plus three workers needs at least four calls, and 0.95⁴ is about 81%. Each step needs schema validation or human sampling, or the weakest link sets the accuracy of the whole chain.

**Context contamination** occurs when a shared blackboard or common history broadcasts one wrong intermediate result to every role. Later roles quote it, repeat the error, and obscure its origin. More roles and longer contexts make contamination easier to spread. The defenses isolate role context, keep shared state read-only with version numbers, and validate key writes.

**Cost blowup** follows from calls equal to roles times rounds, and tokens grow because each role restates context; debate and retries magnify both. Treat budget caps and round limits as launch conditions, and assign low-cost steps such as format conversion and extraction to smaller models.

**Debugging difficulty** arises because state lives in multiple role memories, messages, and turns, and changing one prompt can shift the entire chain. A delivery consists of multiple calls and messages; the error can originate at retrieval, calculation, orchestration, context, or phrasing. Trace logs, step replay, and step-level attribution are the main tools for locating it.

| Failure mode | Mechanism | Early signal | Defense |
|---|---|---|---|
| Cascading errors | One-step errors pass down the chain and amplify | Confident output, yet individual samples are wrong | Schema checks per step, human sampling at critical steps, eval set as a backstop |
| Context contamination | Shared state broadcasts an error to other roles | One role's output carries another role's wording or data | Isolated role context, read-only shared state, version numbers |
| Cost blowup | Roles × rounds × context restated on every pass | Bill rises while quality stays flat | Budget cap, round limit, smaller models for routine work |
| Debugging difficulty | State scattered across roles and rounds | Fixing one bug creates three more | Trace logs, step replay, error reasons carried in state |

## The MAST findings

UC Berkeley's MAST (Multi-Agent System Failure Taxonomy) study (arXiv:2503.13657) annotated 1,642 execution traces from seven mainstream multi-agent frameworks and identified 14 failure modes in three categories.

Specification and role-design problems (FC1) account for 44.2%; inter-agent misalignment (FC2) accounts for 32.4%; task verification gaps (FC3) account for 23.5%. Across the same data, task failure rates range from 41% to 86.7%. Such a broad failure distribution, concentrated in coordination structures and verification mechanisms, means most problems trace to organizational design; attributing them to one model's single-step capability is incomplete.

Explicit verifier roles reduce failures. Systems with verification, including MetaGPT and ChatDev, fail less overall; verification still does not guarantee correctness. ChatDev achieves only 33.33% correctness on ProgramDev. The effect of a verifier depends on task specification, inspection depth, and role boundaries; adding a review role does not repair organizational defects.

## The limits of final-answer evaluation

Single-agent evaluation usually gives one model one prompt and compares the answer with a reference. A multi-agent delivery is a product of multiple calls and messages; the same wrong answer could come from retrieval, calculation, decomposition, contamination, or phrasing. Comparing final answers cannot identify the failing step.

MAST's failure distribution shows that most failures surface during execution and acceptance: FC1 appears during execution though its root cause lies in task specification and role design; FC2 occurs during agent interaction; FC3 is detected only at the final output. A normal-looking final answer does not imply a correct process. Later polishing can mask an error, and the symptom may be repeated steps, premature termination, or progress on a false premise.

Multi-agent evaluation therefore needs trajectory logs, step replay, attribution by node and message, and regression sets organized by failure mode (3.10.2.7). Without observability, multi-agent systems accelerate errors and make them more credible, and debugging costs rise well above single-agent levels. Delivery by multiple roles also raises the question of responsibility: nothing assigns blame by default, and a complete trace is what lets responsibility and improvement land on specific steps.

## The three-question checklist and five tasks

Run a single agent with tools against the eval set first. If it passes, stop; if it fails, ask three questions. All three must answer yes before multi-agent is allowed; any no sends the design back to a single agent for better tools, prompts, or memory.

First, can the task be split into independent subtasks with clear boundaries? Second, do the roles need different tools, contexts, and constraints? Changing a system prompt alone does not create a division of roles. Third, has a single agent with tools demonstrably failed, with evaluation data behind that judgement?

\`\`\`text
task arrives
  └─ run a single agent + tools against the eval set (3.10.2.7)
        ├─ passes → done
        └─ fails → three questions
              ├─ any no → back to a single agent: tools / prompt / memory
              └─ all three yes → go multi-agent, and install every guardrail in the same change:
                   budget cap | per-step timeout and retry | human gate | trace log
\`\`\`

| Task | Q1 splittable | Q2 distinct roles | Q3 single-agent shortfall | Verdict |
|---|---|---|---|---|
| A: How does my chapter 3 average compare with the class? | Weak (lookup plus calculation) | No (both are tool calls) | No | Single agent |
| B: Grade 500 assignments one by one | Yes | No (one grader role × 500) | No (slow but feasible) | No new roles; parallel workers |
| C: Weekly course-update digest | Yes | Yes (diff, verification, and writing use different tools and contexts) | Yes | Orchestrator-worker |
| D: Emotional complaint from a learner | No | No | No | Single agent; lookup plus apology template |
| E: Pro/con debate showcase | Yes | Yes (isolated sides, independent judge) | Yes | Debate mode, with guardrails |

Two misjudgements are easy here. A large task does not automatically call for role differentiation: 500 assignments need parallel throughput, and multiple copies of the same grader can do the work; designing five roles adds calls and consistency risk. A large number of roles does not make splitting worthwhile either: splitting D into fact-checking, empathy, and reply generation only increases latency and failure surface, while a single agent with a lookup tool is faster and more stable. For E, cap rounds and budget, use a stronger independent judge, and require the judge to look for flaws before agreeing, which reduces mutual agreement bias.

Only tasks such as C and E, where roles, tools, and contexts genuinely diverge and evaluation shows a gain, belong in multi-agent.

## Guardrails and stop signals

Any design that ships multi-agent must install guardrails in the same change: a budget cap against rising role and round counts; per-step timeouts and retries so one stalled step cannot block the chain; human gates before irreversible actions such as publishing, payment, or awards; and trace logs recording every step's inputs, outputs, tool calls, and errors for attribution and replay.

Failures must reach the orchestrator with a cause. It should distinguish tool timeout, missing data, permission denial, and invalid model output; the corresponding actions are retry, supply data, request authorization, and reject. Every exception collapsing into "retry" hides the difference. A budget cap is a launch condition; it cannot be postponed until after launch.

Stop splitting when the task can be answered in one turn; roles differ only by prompt; there is no eval set or baseline; errors are costly and no one reviews; the budget is tight; or the team cannot maintain N role cards. If no one can explain six months later why a role card reads the way it does, maintenance has failed.

Shipping multi-agent without guardrails transfers control of cost, latency, and error propagation to the model.

## Putting the checklist into code

The script below implements the three questions with the standard library and includes cases A–E. \`decide()\` returns USE only when all three conditions are true; otherwise it returns AVOID with reasons.

\`\`\`python
# multi_agent_decision.py — exercise: turn the three-question checklist into code (stdlib, runs offline)
# The three questions (section 4):
#   Q1 splittable    can the task be split into independent subtasks with clear boundaries?
#   Q2 distinct_role do the roles / tools / contexts really differ? (a new system prompt is not enough)
#   Q3 single_fails  has a single agent + tools demonstrably failed, or missed the eval set?


def decide(splittable, distinct_role, single_fails):
    """Go multi-agent only when all three are true; otherwise avoid it and say why"""
    reasons = []
    if not splittable:
        reasons.append("not splittable: splitting only adds communication and failure surface")
    if not distinct_role:
        reasons.append("homogeneous roles: a new prompt is not a division of labour")
    if not single_fails:
        reasons.append("a single agent + tools can do it: multi-agent is pure overhead")
    if splittable and distinct_role and single_fails:
        return "USE", reasons + ["all three pass: division of labour yields measurable gains; go multi-agent and install guardrails"]
    return "AVOID", reasons


CASES = [  # (task, splittable?, distinct roles?, single agent + tools fails?)
    ("A: what is my average versus the class", False, False, False),
    ("B: grade 500 assignments one by one",     True,  False, False),
    ("C: weekly course-update digest",          True,  True,  True),
    ("D: handling an emotional complaint",      False, False, False),
    ("E: pro/con debate showcase",              True,  True,  True),
]

if __name__ == "__main__":
    for name, q1, q2, q3 in CASES:
        verdict, why = decide(q1, q2, q3)
        print("[%s] %s" % (verdict, name))
        for line in why:
            print("    - %s" % line)
\`\`\`

The script can be run to check the five verdicts. It compresses the judgement into booleans for demonstration; in a real project the third argument is better replaced with the most recent eval pass rate or a confidence interval, so selection rests on a comparable baseline.

Two minimal experiments show how failure propagates. In the first, modify \`Calculator.run\` in chapter 02 so the average always returns None while \`ok=True\` stays set, then watch None pass through \`require()\` to delivery; this shows a schema that checks shape but not content will admit the error. In the second, add a dirty record to \`Retriever\`'s archive, such as setting one learner's third score to 150, then observe the calculator and writer produce a wrong conclusion while their code remains correct; this shows that shared context needs read-only constraints and content validation.

The checklist and the experiments serve the same purpose: make the decision to add agents depend on measured failures, not on the appearance of a team.

## Key points

- Four typical multi-agent failures are cascading errors, context contamination, cost blowup, and debugging difficulty; local success does not guarantee an end-to-end correct result.
- MAST annotated 1,642 traces from seven frameworks and identified 14 failure modes; FC1 accounts for 44.2%, FC2 for 32.4%, and FC3 for 23.5%, with framework task failure rates between 41% and 86.7%.
- Final-answer comparison cannot attribute failures; trace logs, step replay, and regression sets organized by failure mode are baseline capabilities.
- Go multi-agent only when all three checklist questions answer yes, and use a single agent with tools as the evaluation baseline; large tasks can be handled through parallelism, and a large number of roles does not justify multi-agent, because the value comes from genuine divergence in tools, contexts, and constraints plus measurable gains.
- Budget caps, timeout and retry policies, human gates, and trace logs are launch conditions, and failure reasons must travel upward with results.
`;export{e as default};