var e=`---
title: MLflow's platform boundary: unified governance across classical ML and GenAI
date: 2026-09-04
category: ai-basics
summary: When classical models, agents, prompts and traces coexist in one organisation, MLflow aims at a unified AI engineering governance surface rather than a single LLM observability tool.
tags: [framework, evaluation, observability, mlflow, architecture]
keywords: [MLflow, AI engineering platform, model registry, unified governance, experiment tracking]
draft: false
---

Which models were shipped last quarter, who approved them, and how did they perform in production? In many organisations that question requires querying three systems, asking two people, and assembling a summary that nobody is prepared to sign. The recommender still runs batch jobs on a scheduler, the agent's traces live in another dashboard, prompts sit in someone's editor, and model versions are recorded in a shared spreadsheet. Each piece still operates alone. Together, they belong to no one.

MLflow's README describes itself as The Open Source AI Engineering Platform for Agents, LLMs & Models. The key point is that agents, LLMs and models share one platform subject. Once the subject changes, the first question changes with it: not how one LLM application is observed, but how classical ML, LLMs, agents, prompts, traces, evals and models are brought under one governance scheme when they coexist in the same organisation.

## Expansion of the platform subject

Most LLM platforms are built around four capabilities: traces, evals, prompts and feedback. Their product narrative centres on how a single LLM application is developed, observed and evaluated. MLflow covers those four and lists a longer set: agents, LLMs, ML models, experiment tracking, model registry, deployment, observability, evaluation, prompt optimization and an AI Gateway.

The length of the list is not the point; the level at which each capability sits is. Experiment tracking is listed beside prompt optimization, and model registry beside AI Gateway. That arrangement presents the product as a broad AI engineering operating surface rather than a specialised tool for one class of object.

A tool may serve a single object type and still have a detailed feature list. A platform must first define which objects it governs. A tool's boundary is defined by its object; a platform's boundary is defined by governance requirements.

## How two platforms emerge

Few teams decide at the outset to maintain two systems. The split develops gradually. Existing models still need tracking and a registry, the new agent needs traces, evals and prompt management, and permissions, cost and deployment records each get a different home. Every requirement has a ready-made answer. By the third or fourth adoption, the organisation realises it is running two platforms with incompatible semantics.

The cost is mainly labour, not licence fees. The same evaluation conclusion is recorded twice, and accounts and permissions are aligned twice. The quieter loss is that assets cannot move: an experiment on an old model and a trace from a new agent could inform each other, but in separate systems they never meet.

Permissions and cost are the easiest to overlook because neither belongs to a single model. Inference spend appears in one platform's usage report, agent token consumption in another, and the monthly total depends on summing two exports. The same data scientist holds roles in two systems; when that person leaves, a missed account is often not noticed immediately. Once these links split, an audit turns from a query into a reconstruction.

MLflow's route brings both halves onto one governance surface, so that classical ML and GenAI share a single subject.

## The expansion occurs at the platform layer

If the change were only cosmetic, the README would still centre on runs, metrics and models. Instead, tracing, evaluation, prompt registry and AI Gateway appear alongside them, indicating a change at the level of the platform subject.

The sequence runs from model lifecycle to application lifecycle and then to agent and GenAI workflows. The first supplied registry and deployment semantics; the second introduced trace, prompt and eval. Both sets of objects end up under one naming scheme and one ledger.

The AI Gateway on the same list indicates that the platform treats the entry point of model calls as its own responsibility: it leaves a trace where the call occurs, not only afterwards. A tool concerned only with observation has no reason to manage that entry point. A governance surface must cover it, or the first page of the ledger stays blank.

## Four neighbouring routes

| Framework | Its primary question | Position relative to MLflow |
|---|---|---|
| Langfuse | How to bring an LLM product's engineering surface into one platform | MLflow is broader, covering governance of classical ML and GenAI together |
| Phoenix | How to diagnose traces and evals openly | MLflow is closer to a unified engineering platform |
| promptfoo | How to run CI-style AI tests | MLflow is a platform base rather than a dedicated regression harness |
| DeepEval | How to write eval tests code-first | MLflow is oriented to organisation-level infrastructure rather than a test library |

The difference among these routes is often summarised as the degree of LLM-native focus; more accurately, their platform boundaries differ. A test-oriented route is more direct on assertions and CI, a diagnosis-oriented route goes deeper on openness, and a platform-oriented route carries registry, deployment, permissions and multi-person collaboration at once, at the cost of sharpness on any single item. Feature tables make the tools look similar; what matters is where the main problem sits.

## Signals for this route

Having classical ML and GenAI in the same organisation is the clearest signal. Already using MLflow and wanting to bring LLMs and agents onto the same platform is another typical case, since extending an existing base costs less than starting over. The remaining signals take the form of refusing a split: governance, registry and deployment should not exist in duplicate; evaluation and tracing need to enter a larger AI lifecycle rather than stop at a dashboard; and the team wants a unified platform rather than the strongest feature of a point tool.

A more useful self-check than a feature matrix is to list the AI assets an organisation holds, including classical models, LLMs, agents, prompts, datasets, traces and registries, then answer one question: is the missing piece an LLM-native platform, or a unified AI engineering governance surface? That answer settles the choice between a tool and a base.
`;export{e as default};