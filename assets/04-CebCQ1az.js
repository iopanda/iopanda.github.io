var e=`---
title: Idempotency, compensation, and engineering boundaries in durable execution
date: 2026-09-04
category: ai-basics
summary: Durable execution platforms record history and restore workflow state, while decisions about repeating side effects and triggering compensation remain design responsibilities.
tags: [framework, workflow, orchestration, temporal, reliability]
keywords: [durable execution, idempotency, compensation, retry policy, engineering boundaries]
draft: false
---

A retry can send the same confirmation email twice. The workflow itself has not malfunctioned; it has faithfully executed the instruction to run that step again. This example marks the boundary between what a durable execution platform provides and what the application must define for itself.

Durable execution rests on an event history. Workflow code runs deterministically, and the commands it issues together with the results returned by activities are appended to an immutable log. When a worker fails, another worker loads that history and re-executes the workflow code, matching each new command against recorded events to rebuild in-memory state and resume. Activities whose results are already recorded are not invoked again. This mechanism makes process progress independent of the survival of a single process, and its coverage stops there. It does not establish whether a refund may be issued twice, whether a failed step should trigger compensation, or whether an external endpoint deduplicates requests. This section examines which responsibilities the platform carries, which must remain in workflow and activity design, and which costs the engine imposes over the system's lifetime.

## What the platform provides and what it leaves open

The platform's list is concrete: record history, restore state, schedule retries, and resume execution. These four capabilities are implemented more reliably than an in-house equivalent, and the mechanism is straightforward, since deterministic replay reconstructs state from event history. The other half of the problem stays with the designer. Can this side effect be repeated safely? Should this failure enter a compensation path? Is this external call idempotent? The answers live in business rules, not in framework documentation.

The consequences are direct. Calling a refund endpoint twice produces two refunds; resending a notification delivers two messages. The more complete the recovery, the more certainly an unprotected side effect is duplicated. The platform can guarantee that the workflow keeps running; it cannot guarantee that continuing is correct. The claim that adopting Temporal yields reliability inverts the relationship: the platform turns recovery from impossible into possible, and the remainder still has to be finished by the application.

## Classifying retryable failures

Temporal treats retries as a first-class concept at both the service and the client layer. Retry policies, non-retryable error types, and timeouts are named objects rather than conditionals scattered through application code. This does not mean every error deserves a retry. A workable classification distinguishes three classes: transient faults such as a briefly unavailable downstream service are candidates for retry; an operation that may already have taken effect but whose result was not recorded will duplicate its side effect when retried; failures such as violated business rules, invalid parameters, or insufficient permissions cannot be recovered by repetition and belong to a compensation or manual path.

Sorting errors into these classes is a human decision, and the cost of a mistake is asymmetric. Treating a non-retryable failure as retryable reliably turns one failure into two or three; abandoning a retryable transient failure early escalates a brief disturbance into a manual intervention. Temporal's contribution is to make the classification explicit: every activity declares its retry policy, its non-retryable errors, and its timeout limits, so the judgement becomes a configuration that has to be answered rather than a comment nobody reads.

## Idempotency in practice

Workflow replay re-executes workflow code to rebuild state and never re-invokes completed activities. An activity still has to be idempotent, because it runs again when it times out, when its worker crashes, or when its completion never reaches history. Retry belongs to the normal execution path rather than an error branch, so idempotency is a default requirement for any activity with external effects, not an optional refinement.

The techniques predate Temporal: unique keys or upserts for database writes; a business idempotency key on outbound messages so the receiver can deduplicate; conditional updates for quota decrements instead of read-then-write; an idempotency key supplied to a payment API. None of these depends on the engine, yet without them the recovery guarantee has nowhere to land. A workflow that resumes into an unknown state where some subset of actions may already have occurred is harder to reason about than one that failed cleanly.

## Compensation as a reverse business operation

A distributed process has no real rollback, only a compensating business action. An email that has left cannot be recalled and can only be corrected by another message; a completed charge cannot be erased and can only be refunded. Compensation must therefore be an action the business can execute, repeat, and explain, not an API call added to an exception handler.

Repeatability matters most. If recovery is interrupted and compensation runs again, a non-idempotent compensation produces a second refund or a second correction notice, and the recovery path becomes a new source of risk. Some operations are irreversible, and their placement deserves a separate review during design: irreversible steps should be deferred or reduced rather than placed after an earlier step that is likely to fail.

## Cost and applicability

Temporal's strong guarantees come with explicit conditions. Nightly batch jobs are expressed more directly in Airflow; lightweight flows inside a Python application fit Prefect more easily; problems centred on data assets and lineage fit Dagster. Temporal suits processes genuinely governed by state-recovery semantics: long execution periods, waits and external events, and failures that cannot be handled by restarting from the beginning.

The judgement is about cost, not preference. Adding an engine adds a stateful service, a deployment that needs long-term operation, and a history store that grows continuously. Those costs do not disappear once the process stabilizes; they persist for as long as the system exists. State semantics that are never used are pure fixed overhead, which is why the question of whether to adopt the engine should be answered before the question of how.
`;export{e as default};