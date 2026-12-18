var e=`---
title: Positioning evaluation tools: Langfuse, Phoenix, MLflow, promptfoo and DeepEval
date: 2026-09-04
category: ai-basics
summary: Placing Langfuse among four neighbouring evaluation tools shows how their questions differ and where the platform model is most often misapplied.
tags: [framework, evaluation, observability, langfuse]
keywords: [tool selection, LLM observability, regression testing, experiment tracking, prompt evaluation]
draft: false
---

Selecting an evaluation tool tends to collapse into a feature comparison: metric counts, integrations, dashboard quality. Such comparisons rarely produce a decision, because the tools address problems at different stages. Some run inside a pipeline, some observe production, some assert within code, and some keep a record of experiments.

Placed back on that map, Langfuse has a fairly clear position. It is not a CI-style test harness, not a purely code-first evaluation library, and not a general AI/ML experimentation platform. It is an LLM-native AI engineering observability platform. The qualifier carries two boundaries: LLM-native says it covers only the LLM application layer, and observability says it attends to what has already happened.

## The orientations of four neighbours

Phoenix is closer to an open observability and diagnosis workbench: the platform supplies data and an interface, and the analyst chooses how to slice and drill. Langfuse is closer to a productised LLM engineering platform whose paths are preset, trading flexibility for consistency.

MLflow covers more ground as a broad AI/ML engineering platform, with models, experiments, registries and deployment inside its vocabulary. Langfuse stays at the LLM layer but goes deeper there: traces, scores, datasets and prompts are its primary objects rather than add-on plugins.

promptfoo is a CI-style testing, regression and red-team framework. It executes a batch of cases and returns pass or fail. Langfuse handles production observation and feedback return, concentrating on what occurs in production rather than whether a release should be allowed through.

DeepEval is a code-first library for authoring evaluations. The evaluation logic is expressed as code, runs under a test runner such as pytest, and shares pass or fail status with the rest of the suite. Langfuse is closer to a place for team collaboration and product iteration, where scores inform discussion and decisions rather than a single assertion.

The four tools frequently coexist in one organisation. Training and model management go to MLflow, pre-release case regression to promptfoo, evaluation logic to DeepEval, and the production chain is observed in Langfuse. The useful question is which layer is currently missing; that layer deserves the investment, not whichever row is absent from a feature table.

## The platform route rests on its own assumptions

The four orientations start from different assumptions. A test framework assumes the problem is already defined and the remaining work is repeat verification. An evaluation library assumes the team will write code and own the criteria. A diagnosis workbench assumes the analyst has time to explore. A platform assumes the system already runs in production, more than one person is involved, and the problem changes daily, so a place is needed that retains what happened, attaches judgements, and feeds improvements into the next iteration.

These assumptions do not conflict and can hold at once. Asking whether Langfuse or promptfoo is better therefore has no clean answer, because they occupy different stages: one intercepts at the entrance, the other observes during operation.

Being a platform also delays the return. A test framework shows its first failing case on installation day; for the first two weeks a platform may only add a few dashboards. The value appears when a production incident is traced back, a failed sample is filed, or a prompt version is compared.

One cost is easy to overlook: data becomes sticky. After months of traces and tens of thousands of scores, migration no longer means swapping an SDK; it means discarding history. When choosing a platform, whether it exports data over an open protocol matters more than how polished its reports look.

## Where it fits and where it does not

Langfuse sits naturally when the system has reached product-level collaboration, when production traces, feedback, scores, prompts and datasets need one place, when the team seeks continuous improvement rather than a one-off test, and when both the API and the platform surface matter.

A platform of this kind is unsuitable when the need is only a CI regression tool, tests written in code, a general ML/AI governance platform, or a system still at a lightweight single-machine experimental stage. The limitation is not capability; the corresponding problem has not appeared, and adopting a platform early adds maintenance.

Another common state deserves naming: monitoring, metrics and tests all exist, with no connection between them. Adding more of any one yields little. What is missing is the layer that links them, which is the reason the platform position exists.

## Common misapplications of the platform position

The most frequent mistake is not selecting the wrong tool but treating a platform as a release gate. After deploying Langfuse, a team waits for it to block a bad release in the pipeline and finds that it never does. It does not define what counts as bad, and it does not issue a pass or fail verdict before a merge.

A second mistake runs in the opposite direction: the platform is deployed, but decisions still rest on screenshots and verbal summaries. The data is centralised while the process stays unchanged, so the loop still does not turn.

A subtler mistake equates the platform with evaluation itself. The dashboards are well built, but score dimensions lack a definition and anyone can write a score, until no one knows what the number means. Once scores lose comparability, the platform degrades into a more expensive log browser.

A tool's position follows the question it answers. Langfuse answers what is happening in production and whether the system is improving, not whether a change may be merged. Separating those two questions keeps selection from going astray.
`;export{e as default};