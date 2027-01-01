var e=`---
title: Long-running workflows: human intervention and external events
date: 2026-09-04
category: ai-basics
summary: Long-running workflows are dominated by waiting and recovery; human approvals, external callbacks, timers, and schedules must be part of the execution model to preserve state across long spans.
tags: [framework, workflow, orchestration, temporal, human-in-the-loop]
keywords: [long-running workflow, human-in-the-loop, external event, signal, timer, schedule]
draft: false
---

The dominant cost of a long-running workflow is waiting: human approval, external callbacks, periodic checks, and asynchronous responses from remote systems. Computation typically finishes in milliseconds, while the wait can span hours or days. If the wait is not recorded by the execution system, it survives only as a thread sleep, a registered callback, or a row in a timer table inside application code, and it disappears when the process exits. Temporal's fit for this problem comes from treating workflows that wait on the outside world as a basic form of the execution model rather than only as step graphs.

## Waiting as durable state

Human approval, external callbacks, user confirmation, long delays, and periodic advancement separate a process's real progression from its computation time. Traditional schedulers assume that a run completes continuously and therefore focus on task order and resource allocation. A durable execution engine represents waiting as part of process state, so the process retains the conditions for continued progress even when nothing is executing.

In Temporal, timers, signals, and schedules are all persisted server-side. A workflow waiting for human input registers a signal wait and can release its worker; when the signal arrives, it is written to workflow history and triggers a new workflow task. Process restarts, deployment replacements, and machine reclamation do not change the stage the workflow has reached; a new worker restores the wait from history. This is what makes waiting independent of any single surviving process.

## Waiting, recovery, and compensation

When a workflow waits for human confirmation after step A, subsequent compensation logic must know which actions were completed before the wait. If waiting information is spread across several tables and patches, the rollback point has no reliable basis. Losing a wait often produces no explicit error: the workflow stays in a waiting state indefinitely, neither completing nor failing, and monitoring tends to classify it as healthy.

Once waiting is part of the state machine, timeouts, cancellation, compensation, and continued advancement share one event history. Timeouts are expressed by timers, cancellation is recorded as an explicit event, and compensation runs according to the results of completed activities. Recovery reads the position before the wait from history instead of re-deriving it.

## Human intervention, external events, and schedules

Human approval enters a workflow through a signal. A decision submitted by a user or an external system is written to workflow history and becomes a state transition. Signals arrive asynchronously, possibly before the workflow registers its wait or later than expected; the execution model records their arrival order so replay produces consistent results. For workflows that wait on several inputs, signal ordering and state checks need explicit design so that a late event does not overwrite an earlier decision.

Timers express timeouts, delays, and periodic checks, while schedules start new executions on a cadence. Together the three cover external triggers in long-running processes: signals express external decisions, timers express time conditions, and schedules express repeated triggering. All three are persisted server-side and do not depend on a thread or callback function in a process.

AI systems take the same shape. An agent waits for human approval before an action, long documents are processed in stages, and external tools or remote jobs call back later. The first implementation is usually a loop, a few conditionals, and a state table. Once requirements grow to include timeout reminders, late callbacks, and mid-course revisions, patch-based implementations struggle to maintain consistency. The need is an execution model with waiting and recovery semantics, not an additional scheduler.

## A method for designing waiting points

An analysis of a long-running workflow can list every waiting point and record who supplies the input, where execution resumes, how rejection is handled, and what timeout applies. Each waiting point should answer four questions: who provides the input; which step resumes when it arrives; what happens when it is rejected or invalidated; and how long a silence counts as abnormal. If these answers are unavailable, the wait has not been designed and simply has not failed yet.

When a substantial share of waits depends on state patches, the root cause lies in the execution model rather than in the scheduler. Replacing the scheduler changes how tasks are triggered; it does not add durable waits, external event intake, or recovery semantics. This judgment matters for agent workflows in particular, because approvals and callbacks tend to multiply as the scope of the business process grows.

## Key points

- The main cost of a long-running workflow is waiting; computation time is usually negligible.
- Waiting must be durable state to survive restarts, deployments, and machine reclamation.
- Signals, timers, and schedules express external decisions, time conditions, and repeated triggers respectively.
- Agent workflows enter the long-running category once approvals, callbacks, and timeouts appear.
- A waiting point without a resume position or timeout definition is direct evidence of incomplete process semantics.
`;export{e as default};