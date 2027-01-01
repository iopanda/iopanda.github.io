var e=`---
title: Comparable evaluation results: baseline management and tool boundaries
date: 2026-09-04
category: ai-basics
summary: Sharing, retrying, logging and exporting determine whether eval results become comparable team assets, and they mark promptfoo's boundary as a quality gate rather than an observability platform.
tags: [framework, evaluation, observability, promptfoo, collaboration]
keywords: [evaluation baseline, regression gate, result sharing, output formats, observability boundary, promptfoo]
draft: false
---

Whether an evaluation conclusion can be trusted depends on whether it can be compared with prior results. If the previous run left no artefact, a reviewer facing a prompt modification cannot answer the only question that matters: is the new version better? promptfoo treats view, share, export, retry, logs, datasets, tags and outputs as first-class capabilities of its testing workflow, not to provide command-line convenience but to make evaluation results comparable, transferable team assets.

## Stable baselines and answerable questions

Without a stable baseline, a team repeatedly faces three questions: did the change improve anything, which result is the latest trustworthy one, and which failures are transient errors rather than real regressions. All three require a reference point, and the reference point can only come from a previous run whose results were preserved.

retry, share, export and list/show appear in different documentation sections but support one property: placing evaluation results in the same coordinate system. A baseline exists only when two runs can be placed side by side; if results live only in an operator's terminal history, comparison depends on personal memory.

Local evaluation carries an implicit precondition: the operator remembers the previous version's behaviour, remembers which cases were deliberately excused, remembers that one failure came from a dropped connection. That precondition holds for one person in one session. Once a week passes, the operator changes, or several versions run in parallel, it fails silently, with no error message.

## The review chain of sharing, retrying and exporting

Team collaboration in this context is not several people viewing one report; it is a set of executable review capabilities: sharing the evaluation definition and results, filtering failed cases, rerunning errored results, preserving output formats for audit or PR attachment, and pulling logs to locate a specific failure path.

Seen individually, these capabilities look like add-ons; seen together, they form a complete review chain. Someone receiving a conclusion can question it, reproduce it and point to the specific step where the reasoning fails. Without that chain an evaluation is a one-off personal action; with it, the evaluation becomes an engineering asset that another person can take over.

Small capabilities therefore deserve attention. Tags make failed cases selectable, datasets keep the comparison sample stable, and export lets a conclusion leave the machine. Their value is not the number of features but the shift from "I believe it improved" to "you can check".

Retrying is the most underrated item. Failures mix two sources: real regressions and dirty data or upstream flakiness. Rerunning failed cases in isolation is the cheapest way to separate them, and the only way to turn "skip it for now" into a responsible decision. Skipping without retrying records noise as a conclusion.

## Layering against observability platforms

The boundaries of promptfoo need to be stated clearly. Scenarios whose primary diagnostic method is tracing fit Phoenix better; a productised platform for feedback, prompts and traces fits Langfuse; coordinating governance for both traditional machine learning and generative AI fits MLflow's wider scope. promptfoo's reasonable position is a quality and security gate, one check on the pipeline rather than a replacement for a complete observability platform.

A gate and an observability system behave differently. A gate operates at a few moments and answers whether this version may ship; its output is a boolean. Observability operates continuously and answers why a specific production error occurred; its output is a causal chain. Using a gate to perform root-cause analysis yields a report with a high pass rate that still cannot explain the bad result.

The reverse also fails. Asking an observability platform to serve as a release gate usually means it never actually blocks a deploy, because its data is voluminous, finely grained and largely unrelated to the change at hand. A gate needs to be narrow and stable; observability needs to be broad and dense. These are different trade-offs, and combining them in one tool weakens both responsibilities.

## The collaboration capability list

When identifying gaps, a collaboration checklist is more targeted than reading several tool comparisons: check item by item whether the team has a shareable evaluation, retries for failed cases, log retrieval, report export and a CI gate, and use the result to judge whether the main complexity lies in the test gate, production observability, or the break between them.

The broken state has a typical appearance: CI maintains a set of evaluations, production incidents are still reproduced manually, and the two samples never match. A gate and an observability system coexist without covering the same object.

The list should be kept. When another evaluation tool is proposed, first check which item of the list the new tool adds or whether it merely makes an existing item more convenient. Most of the time it is the latter. Tool selection is difficult not because of feature tables but because the team must identify which layer it is stuck on.

## Key points

- A stable baseline makes evaluation results comparable and lets a team distinguish real regressions from transient errors.
- Sharing, retrying, logs and export together form a review chain that determines whether an evaluation becomes a team asset.
- promptfoo is suited to a quality and security gate and should be layered with platforms such as Phoenix, Langfuse and MLflow.
- Gates and observability systems operate at different time scales and granularities; combining them in one tool weakens both.
`;export{e as default};