var e=`---
title: Production root cause analysis: workbench positioning and tool boundaries
date: 2026-09-04
category: ai-basics
summary: Where Phoenix sits in production diagnosis, the order in which spans are traced back, and the boundary between it and prompt management or CI gating tools.
tags: [framework, evaluation, observability, phoenix, troubleshooting]
keywords: [root cause analysis, call chain, distributed tracing, experiment comparison, tool selection]
draft: false
---

A complaint that "this answer looks off" translates poorly into an engineering action. The investigator cannot tell whether retrieval missed a relevant passage, a constraint dropped out of the prompt, or the agent picked the wrong tool an earlier step or two ago; rerunning the same question may return a normal result. Knowing that a fault exists while being unable to point at its location is the normal state of most LLM applications once real traffic arrives.

Phoenix earns its value in exactly that state. Tools that merely display traces are not rare; what distinguishes Phoenix is that diagnosis and experimentation share one open workbench, so a vague report can progress into a reproducible conclusion.

## Data requirements of production diagnosis

What production diagnosis lacks is rarely one more metric. A falling score establishes that a problem exists but not which layer holds it. Effective investigation rests on four conditions: samples drawn from real traffic, a complete call chain spanning every stage, the inputs and configuration capable of reproducing the failure, and an experiment environment that compares a change against its baseline.

Each condition does specific work. Hand-constructed question sets seldom produce the strange answers that matter, so samples must come from production; answer quality usually accumulates over retrieval, generation and tool calls, so the chain must cover all of them; without the original retrieval results and model settings, the failure cannot be replayed; and if old and new versions cannot be scored on one baseline, the only available measure is a subjective impression. Phoenix is organised around these four conditions.

## Tracing spans backwards

Root cause analysis in a system of this kind decomposes into four questions answered in order.

The first is which step went wrong first, a matter of vertical location that drills from the final response down to individual spans. The second separates retrieval failure from generation failure, whose remedies differ entirely: weak recall calls for changes to the index, chunking and query rewriting, while generation drift calls for prompt and model changes. The third separates a tool-call error from a failed prompt: tool-call errors usually concentrate in arguments and timing, whereas a failed prompt often manifests as one constraint diluted across a long context.

The fourth question is the hardest and the most frequently skipped: is this a single anomaly or systematic drift? A lone error may clear after a retry; a batch of errors pointing the same direction usually indicates a changed upstream data source, a regressed prompt version, or a rebuilt retrieval index. The first case calls for fallbacks and retries, the second for rollback and re-evaluation. Confusing the two keeps a team patching individual cases while overall system quality declines.

The difference between a workbench and a dashboard appears here. A dashboard reports the distribution and the anomaly rate, which makes it an alarm. A workbench lets the investigator enter that distribution at one point, read the input and output of every span on the chain, and add the sample to a dataset for comparison, which makes it a diagnosis.

## Tool boundaries and selection

Phoenix covers a broad range of capabilities but is not the only answer to every question. The criterion is the object of the current problem rather than the length of a feature list.

| Problem to solve | More suitable tool |
|---|---|
| Productised prompt management, user feedback and platform collaboration | Langfuse |
| CI gates and red-team regression | promptfoo |
| Assertions written directly in a Python test suite | DeepEval |
| One platform for classical machine learning and GenAI | MLflow |

If the priority is folding prompt versions, user feedback and review flow into a productised loop, Langfuse fits more naturally. If a regression set must run before every release and block degradations, promptfoo is more direct. If a few assertions belong inside an existing test suite, DeepEval has the lower integration cost. If the organisation already manages conventional models on MLflow and wants GenAI on the same platform, MLflow offers broader coverage.

Conversely, assigning platform governance, CI gating or pure code testing to Phoenix produces something that runs but contradicts its design intent. Its strength appears at the stage where assertions are not yet clear and the cause can only be found by observation.

## Positioning as a hub

The most natural place for Phoenix is the hub where tracing, diagnosis and evaluation analysis meet. Production traffic connects from above, datasets and experiments flow out below, and the span structure of OpenTelemetry and OpenInference brings different frameworks in without first migrating the system to another platform.

Its working objects are equally specific: production incidents, quality drift and experiment comparison. All three share one property, namely that the answer is not yet known. When the answer is known, what is needed is a gate; when it is not, what is needed is a workbench.

## Key points

- Production root cause analysis relies on real samples, a complete call chain, reproducible context and a comparison environment.
- The order of investigation is: locate the failing step, separate retrieval from generation, separate tool calls from prompt failure, then judge a single anomaly against systematic drift.
- Phoenix is bounded to exploratory diagnosis; platform governance and CI gating belong to the corresponding tools.
- Its proper role is the hub joining production traffic, datasets and experiments.
`;export{e as default};