var e=`---
title: Production governance beyond the trace viewer
date: 2026-09-04
category: ai-basics
summary: How MLflow's feedback, artifact storage, access and cost governance extend the platform boundary from diagnosis to long-term operation.
tags: [framework, evaluation, observability, mlflow, monitoring, governance]
keywords: [MLflow, tracing, cost governance, access control, artifact storage]
draft: false
---

An alert fires at two in the morning, and a trace shows one call running three seconds slow. The span tree is intact, and the retrieval hits are present. Three questions follow with no answer: who approved this version, which team owns this month's spend, and who finally handled last week's batch of poor feedback.

All three facts were recorded somewhere in the same system, but they have never been read together. The MLflow README places observability, evaluation, AI Gateway, prompt management and cost control on one product surface, and the TypeScript SDK together with the local docker-compose stack makes the direction explicit: the project does not only record experiments, it is extending toward production governance. The boundary question therefore shifts from whether the system can trace to whether it can be governed and operated over time.

## Single traces and steady state

One trace answers where a request became slow or wrong. It does not answer whether the service is still at steady state: whether the error rate is climbing slowly, whether retries on one tool call have become routine, or whether yesterday's prompt release doubled response length.

MLflow treats these questions as production concerns: whether the service runs stably, whether cost is visible, whether permissions and access are controlled, and whether traces feed back into governance actions. The last item is the most easily skipped. A trace is not an endpoint: if no one changes a prompt, threshold or deployment after reading it, the trace is only post-hoc reading. The platform's value lies in closing the loop — from an anomalous trace to an evaluation, a change, and observed differences in the next trace.

The two product types optimise different targets. A diagnostic tool optimises the speed of one investigation: filter, zoom, compare two traces, locate the problem and close. A governance platform optimises whether similar problems recur: which run, version and deployment a trace belongs to, and whether a fix left a record. The former needs no long-term memory; the latter depends almost entirely on it. Acquiring only the former while expecting the latter's problems to disappear means every alert restarts from zero, and speed does not reduce the debt.

## Online feedback as a platform object

The TypeScript SDK provides logFeedback and typed trace assessments, so feedback and evaluation results can be recorded as platform objects and associated with traces, runs and model versions, rather than existing only as attachments to exported tables.

How feedback is graded determines whether it enters a handling process. Online feedback falls into roughly two kinds: one reports unsatisfactory answer quality, the other reports an incorrect price. The first is an assessment; the second is an incident requiring immediate handling. Once a severity level is recorded through value or a custom field, feedback can enter triage instead of accumulating in an unread inbox. For many teams, genuine operation of an AI system begins with feedback grading.

## The centre of gravity is in the back end

The local docker-compose description shows a stack of at least three parts: a Tracking Server, PostgreSQL metadata and S3-compatible artifact storage. That combination says more about the platform's nature than any interface.

Artifacts are the least conspicuous and least omissible layer. If evaluation datasets, prompt versions, model files and evaluation outputs remain only on personal devices, a review six months later relies on memory. Metadata plus object storage make "which dataset did that evaluation use" a queryable question. Persistence, auditability and reuse are built on this back end, not on the front-end view.

Cost follows the same reasoning. Splitting spend by team, model version and scenario requires every call to be attributable to a run, a version and a consumer; that attribution resides in metadata, not in the request. Cost visibility looks like a reporting requirement but is a metadata design problem. The charts a front end can draw depend on joinable fields in the back end; if that layer is skipped, every later report is assembled by hand.

## Where the platform becomes heavy

Broad coverage has a cost: no single component is necessarily the sharpest. For LLM-native tracing and debugging, Langfuse or Phoenix is more direct; for regression tests in CI, promptfoo is lighter; for evaluation cases written in code, DeepEval is more convenient.

| Primary problem | More direct choice |
|---|---|
| Tracing and debugging a single chain | Langfuse, Phoenix |
| Pre-release regression and red-team testing | promptfoo |
| Evaluation written in code | DeepEval |
| Mixed assets, permissions, cost and audit | A platform such as MLflow |

The table distinguishes the problem's subject rather than ranking tools. When a team has one LLM product line, no legacy models to maintain and no audit inquiries, deploying a registry and permission system often ends with the discovery that a more convenient trace viewer was the real need. MLflow fits teams already facing organisational governance: more than one category of model, more than one prompt version, cost allocated by team, and incidents that must reach a named owner.

## A governance-ops card

The exercise is simple. Write a governance-ops card listing whether the system requires a tracking server, an artifact store, trace feedback, a prompt registry, a gateway and access control, marking each item "required", "not required" or "already in use".

Then add one concluding sentence naming the dominant complexity: diagnosis, testing, or platform governance and operations. That sentence is more useful than any selection checklist, because the three complexities correspond to three tool shapes; a wrong choice usually comes from a team that believed it needed governance when it was driven by one production problem that was difficult to diagnose.
`;export{e as default};