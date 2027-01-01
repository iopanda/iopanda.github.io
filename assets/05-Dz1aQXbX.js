var e=`---
title: A Prefect architecture for a course teaching-assistant agent
date: 2026-09-09
category: ai-basics
summary: How retrieval, generation, grading and email scripts gain retries, concurrency, alerting and deployment structure through Prefect flows and tasks.
tags: [framework, workflow, orchestration, prefect]
keywords: [flows and tasks, task runner, concurrent mapping, automations, work pool]
draft: false
---

A course teaching-assistant system usually consists of several Python scripts: \`retrieve.py\` queries course material, \`generate.py\` calls a model to produce questions and feedback, \`grade.py\` scores submissions, and \`notify.py\` sends email. Each script runs on its own, but the combination lacks shared state, retries and alerting: a model timeout goes unnoticed, a batch of students may remain ungraded for days, and an email failure is discovered only when a student asks. Prefect's role here is to upgrade those scripts into workflows that are observable, retryable and able to react to failures, without first moving to a new scheduling platform.

## Fit and preconditions

The decision for a course assistant rests on the current situation rather than a feature table. The team already has Python scripts for retrieval, generation, grading and notification; it needs retries, caching and timeouts, but has no dedicated scheduling or state-recovery platform; most failures can be resolved by rerunning the step, so compensation logic is unnecessary; event-driven automation is required, for example alerting on failed generation and escalating a grading backlog; and execution must move between a laptop, small containers and on-demand serverless environments. When these conditions hold together, the engineering return from Prefect is high.

The boundary also needs to be checked early. If grading must wait for a teacher's manual confirmation, or a process stops while waiting for a callback from an external registrar, the problem has moved from missing production features to a long-lived business process, and decorators do not address it.

## Splitting flows and tasks

The flow layer carries the complete business process, such as one question-and-feedback session or a batch generation job for a class. The task layer performs the concrete work: retrieving course knowledge, calling the generation model, formatting feedback, sending mail and writing logs. Each step is wrapped as a \`@task\` because each needs its own timeout and retry policy.

Granularity is itself a design decision. Placing retrieval and generation in one task means a retry repeats the whole generation and adds another model call. Splitting too finely turns logs and state into unrelated fragments and makes the point where a flow stopped harder to locate. The test is whether a step is worth rerunning on its own after a failure. When the answer is yes, the step should be a separate task.

## Concurrency and retry policy

The concurrency layer uses \`.map()\` to apply one grading task to a list of students, with the upper bound controlled by \`ThreadPoolTaskRunner\` or \`ProcessPoolTaskRunner\`. That bound determines whether model quota, connections and memory are exhausted within a short period, so it should be set explicitly and raised only after a small batch establishes per-step duration and peak memory.

The retry layer has to distinguish error types. For failures in model or email APIs, \`exponential_backoff\` combined with \`retry_jitter_factor\` spreads retries over time and prevents many tasks from retrying at the same instant. \`retry_condition_fn\` excludes errors that should not be retried: a 401 is a credential problem and a moderation refusal is a content problem, so repeating the call does not change the outcome.

## Automations and deployment shape

The automation layer turns state changes into actions. \`prefect.flow-run.Failed\` can trigger an alert, and a Proactive trigger can escalate or cancel a grading queue that remains unfinished for too long. Deployment should stay simple at first: a hybrid work pool with a local worker covers low traffic, and push or serverless work pools can be evaluated after volume grows. The execution environment should be treated as a component that can be replaced later rather than a permanent architectural commitment.

## Boundaries and operational risks

Temporal and Airflow are not weaker; the subject of the problem differs. The team already has runnable Python scripts and wants the smallest change rather than adopting durable execution state semantics up front, which is where Temporal applies. Tasks are immediate generation, grading and notification rather than a large set of stable scheduled batch DAGs, which is where Airflow applies. Most failures are resolved by rerunning a step, before approvals, multi-day waits and compensation become formal requirements.

That judgment does not hold forever. If the course assistant acquires multi-day approvals or asynchronous callbacks from external systems, that slice deserves a separate evaluation for Temporal. If many scheduled data or evaluation pipelines appear, that slice fits Airflow. Splitting at the boundary by slice costs less than a wholesale migration.

Three risks need control in implementation. \`.map()\` is convenient, and its resource boundary is easy to overlook: submitting an entire class at once exhausts model quota, connections and memory first, and the failures appear as scattered timeouts in the logs, so the concurrency bound must be explicit. Automations tend to become noisy over time; notifying on every failure leads to ignored alerts, while ranking by flow importance or aggregating similar failures is more effective. Work pool selection is easily pushed toward the newest option; push and serverless pools cost little at zero traffic, but cold starts, credentials and debugging costs concentrate in the first incident.

| Question | Conclusion |
|---|---|
| Why it fits | The team already has Python scripts and needs in-place upgrading rather than a platform migration |
| Main value | Retries, concurrency, observability and event responses with relatively small change |
| Poor fit | Processes that have grown multi-day approvals or large scheduled batch pipelines |

## Takeaways

- The precondition is existing scripts, failures that can be rerun, and a need for production features with minimal change.
- Task boundaries follow whether a failed step is worth rerunning on its own.
- The \`.map()\` concurrency bound must be explicit and calibrated through a small batch.
- Automations should be ranked and aggregated by importance; work pools should start from the simplest usable form.
- Once multi-day approvals or large scheduled batches appear, Temporal or Airflow should be evaluated slice by slice.
`;export{e as default};