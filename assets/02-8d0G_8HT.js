var e=`---
title: Durable execution semantics: activities, retries, timers, and signals
date: 2026-09-04
category: ai-basics
summary: Temporal folds activities, retries, timers, and signals into one durable execution model, which defines recovery boundaries and how failures are diagnosed.
tags: [framework, workflow, orchestration, temporal, state, retry]
keywords: [durable execution, activity, retry policy, timer, signal, task queue]
draft: false
---

Treating Temporal as "a task queue with persistence" misses its central design choice. Once a retry is written, the question is no longer how many attempts to allow before giving up; it is whether the retry re-executes a request or a step that is already half complete. Temporal places workflow state, activities, retries, timers, and signals inside one durable execution model, so these control mechanisms can explain one another. A retry creates a wait, the wait is represented by a timer, an external confirmation arriving during that wait is a signal, and whether the workflow advances after the signal depends on the current mutable state.

## Persisted state advancement

Workflow state in Temporal is expressed through workflow history and mutable state. Client requests, activity completions, signal arrivals, and timer firings all produce history events; after an event is appended, the system derives mutable state and hands further progress to the relevant service through transfer tasks and timer tasks. Between two executions the workflow needs no resident process: its state sits in server-side durable storage, waiting for the next task.

This structure removes the dependence on a continuously running process. After a worker exits, a new one can read the history, replay workflow code, and restore pending waits. The history also provides an auditable ordered trace, so the question of why a branch was taken can be answered from the event sequence instead of reconstructed from scattered application logs.

Diagnosis can start by separating two cases. If state did not advance, task dispatch or worker availability is the suspect. If state advanced but the result is wrong, the inputs and produced events of a particular state transition deserve inspection.

## Activities and side-effect boundaries

Workflow code must be replayable, so operations against the outside world — API calls, database writes, message sends — are not placed directly in the workflow. They run as activities, which can fail and be retried, with their results recorded in history; the workflow decides the next step from those results. This division is more than code layering. It defines the recovery boundary: when side effects are mixed with workflow state, a retry can resend an email or repeat a write while the workflow reports success. When side effects live in activities, failures stop at an identifiable step and retries have a defined scope.

Workflow code also has to avoid decisions that differ across replays because of local variables, system clocks, or random values. Most SDKs provide side-effect and deterministic random interfaces for values that must be reproducible. When an activity never succeeds, the workflow remains at that step and the failure point is visible. When side effects and state are blended, the symptom is often "the run completed but the data is wrong", which is far more expensive to diagnose.

## Retry, timer, and signal as formal semantics

A retry policy defines the initial interval, backoff coefficient, maximum interval, maximum attempt count, and non-retryable error types as explicit parameters rather than conditionals scattered through business code. The delay before retry index n is usually

$$
d_n = \\min\\left(d_0 \\, b^{\\,n},\\ d_{\\max}\\right)
$$

where $d_0$ is the initial interval, $b$ the backoff coefficient, and $d_{\\max}$ the maximum interval. Some SDKs add jitter to this value so that many workflows do not retry in lockstep. After an activity fails, the failure event is recorded in history and subsequent attempts are scheduled by the execution model according to the policy, without relying on a sleep inside the application process.

A timer is a durable wait owned by the workflow; a process restart does not lose it, and expiration produces a history event that triggers a new workflow task. A signal is an event written from outside into a running workflow, arriving while the workflow waits and persisting in history. Neither is a thread sleep or callback function in the application; both are formal paths for advancing state.

These primitives cover the control logic most prone to errors in asynchronous processes. Retries raise questions of idempotency and amplified side effects, timers raise the loss of waits across restarts, and signals raise arrival timing and ordering. Delegating them to the execution model means these semantics are defined once and enforced by the system rather than implemented and gotten wrong in every module.

## Schedules and service responsibilities

A schedule is handled by a separate server-side subsystem in Temporal. It starts new workflow executions on a configured cadence and records recent triggering actions. What it triggers is a workflow start, not a wait inside a workflow. Unlike an external cron job, the trigger record is associated with execution records, so the last run remains queryable after a schedule is paused or interrupted.

Internally, the History Service owns events, mutable state, timer tasks, and transfer tasks, persisting workflow tasks and advancing state transitions. The Matching Service owns task queues and worker polling, dispatching tasks to available workers. This split makes "state did not advance" and "the task was never dispatched" distinguishable failure classes: the first points at History, the second at Matching.

## Key points

- History and mutable state turn a workflow into a replayable state machine that needs no resident process between executions.
- Activities isolate side effects, give retries a defined boundary, and make failure locations identifiable.
- Retry policies, timers, and signals are defined by the execution model; restarts do not lose pending waits.
- Schedules are a server-side triggering subsystem, distinct from a wait state inside a workflow.
- The History and Matching split maps onto different directions for failure diagnosis.
`;export{e as default};