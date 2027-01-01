var e=`---
title: Unified governance for coexisting classical ML and GenAI assets
date: 2026-09-04
category: ai-basics
summary: How a split governance surface affects organisations where classical ML and GenAI teams coexist, and how to decide when platform unification is warranted.
tags: [framework, evaluation, observability, mlflow, governance]
keywords: [MLflow, unified governance, model registry, governance surface, platform boundary]
draft: false
---

A classification model, a recommender, an embedding service, a reranker, an LLM support assistant and two agent workflows coexist in one organisation. Such a portfolio usually arises through independent evolution rather than central planning. Its experiments sit on one platform, its prompts on another, its traces on a third, and its deployment records in a ticketing system. Every decision was reasonable; the assets still do not share a ledger.

The telling point in the MLflow README is that it does not treat LLMs and agents as a separate domain. It places agents, LLMs and models in the same narrative and addresses an organisational question: when classical ML teams and GenAI teams coexist, how does the governance surface avoid splitting into two systems?

## The cost of a split

An organisation's AI assets are rarely limited to LLMs. Classification, regression and recommendation models run alongside embeddings, reranking, LLMs and agents, surrounded by a prompt registry and trace, evaluation and deployment processes.

When these assets live on entirely separate platforms, coordination and audit costs rise quickly. Engineers maintain two vocabularies, evaluation criteria are aligned twice, and answering "which version is this model running" requires assembling information across systems. None of these costs appears in a budget line, yet all of them consume judgement daily.

Audit cost arrives later and is more expensive. Reconstructing, six months later, how a quality regression was diagnosed and who signed off requires the evaluation record, the model version and the deployment time to correspond. Split across three places, the reconstruction relies on witness accounts. Governance is fundamentally the ability to establish after the fact what happened; an extra approval layer is only its visible form. Documentation written afterwards cannot satisfy this requirement, because it is second-hand by construction.

## The order of growth and platform form

MLflow did not begin with LLM serving; it began with the model lifecycle and absorbed GenAI afterwards. The order matters: registry, tracking and deployment semantics were established first, and tracing, prompt and evaluation semantics were layered on top.

Lifecycle first and new objects second produces a different system from observability first and lifecycle added later. In the latter case the registry tends to become a registration table: entries are written and then have no defined use. In the former, the platform meets a trace and first asks which run, which version and which deployment it belongs to. The same action carries different information density on two foundations.

The three sets of semantics divide the work. The registry manages versions and approvals and answers which build may ship; tracking manages comparison and answers which build is better; deployment manages rollout and answers which build is live. These are three segments of one process, and separating them invites inconsistency: the registry records an approval, tracking cannot find the matching experiment, deployment cannot show what the release changed.

## Unified governance and best-in-class tools

The two claims are often conflated. Unified governance addresses where assets live, who is responsible and how they are audited; an LLM-native best-in-class tool addresses how smoothly one step works. Both are valid and neither substitutes for the other: the first does not promise that every component is sharpest, and the second does not promise that the components form a whole.

The benefits are clear. Fewer island platforms, more auditable assets, lower coordination cost, and shared governance infrastructure between classical ML and GenAI — permissions, registry and deployment flow require maintenance in any case, and maintaining them twice is unnecessary.

Sharing is frequently underestimated. Two teams' models have highly similar approval logic, version naming and rollback procedures; their differences concentrate in features and evaluation metrics. The reusable portion is larger than intuition suggests, and the non-reusable portion smaller. A split platform duplicates not the models but the ring of infrastructure around them.

The costs are real. Some LLM-native features may not remain the most advanced, since a platform's roadmap follows its widest audience. For a small team with a single LLM product, the whole may feel heavy: with few models, the first task is to configure a registry and permission system, only to discover that what was needed was a more convenient trace viewer.

This is not an argument that unification always wins. When an organisation has one LLM product line, no legacy models and no audit pressure, selecting the most convenient tool for that step is reasonable. Unified governance solves a coexistence problem; without coexistence, the problem does not exist.

## When to unify

The signals are direct: more than one category of AI asset already exists; classical ML and GenAI each operate a platform and have begun requesting each other's data; audit, permissions and cost require a single consistent account; or someone is manually assembling cross-platform reports. The last signal is the most reliable, because a hand-built report is itself the invoice for the split, and the person building it absorbs the cost.

A manual report requires no forecast, only observation. Once it appears, the split has already affected delivery: several hours are spent each week moving data, and the result must be rebuilt the following week. Whether tools can be unified is a selection question; whether unification is worthwhile is answered by that report.

A more concrete self-check is to list the dispersed assets — experiments, registry, traces, prompts, feedback — and record, for each, its current location, its access owner and when it was last inspected. One concluding sentence usually follows: what is the largest cost of the split? If the answer is "one more system to maintain", it may be tolerable. If it is "we cannot confirm which version is serving traffic", the problem extends beyond tool selection.
`;export{e as default};