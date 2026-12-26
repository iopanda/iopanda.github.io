var e=`---
title: Backfill, retry and batch semantics in Airflow
date: 2026-09-04
category: ai-basics
summary: Historical backfill, task idempotency and the data boundary between tasks show that Airflow models rerunnable batch pipelines rather than long-running state machines.
tags: [framework, workflow, orchestration, airflow, backfill, batch]
keywords: [backfill, idempotent tasks, batch pipeline, schedule interval, XCom]
draft: false
---

A workflow that repeats on a schedule implies that historical intervals will need recomputation. After launch, rerunning one day of data is routine work rather than incident handling. Airflow lists Backfill as one of its user interface views, and the official description adds two related conventions: tasks should ideally be idempotent, and tasks should not pass large quantities of data to one another because XCom is a better fit for metadata. Together these conventions indicate that Airflow's workflow semantics belong to batch processing and task scheduling rather than to long-running state machines.

## Batch identity and backfill

Whenever a process repeats on a cycle, three situations arise: a day is skipped, an interval fails, or a logic fix requires recomputing history. All three reduce to one requirement, namely recomputing past batches and producing results consistent with a normal run.

Backfill addresses the re-execution of historical batches and forces two design questions early: what identifies a run, meaning which logical date and which data interval, and whether recomputation pollutes downstream data. Without an explicit batch identity, backfill degrades into rerunning whichever tasks an operator remembers, and the result cannot be verified.

The difference between a manual rerun and a range backfill lies here. A manual rerun rescues one failure and depends on memory; a range backfill requires every run to carry an explicit batch identity and requires the system to treat the past as equally executable as the present. The logical date and data interval provide the basis for that identity.

## Idempotency as a precondition for reruns

The official description states that tasks should ideally be idempotent. Retries, backfills and reruns all occur, so a task that is not idempotent turns duplicate writes and repeated side effects from a code defect into a platform problem: the same data computed twice, the same email sent twice, downstream triggered twice.

Idempotency can be stated in function form:

$$
f(f(x)) = f(x)
$$

Applying the same input repeatedly produces the same result as applying it once. For a data task, running the same batch any number of times converges to one state. Idempotency follows from design rather than from careful operation. Consider a node that lands one day of raw data: an append-only implementation produces a second copy on the second run, while a version that clears the target partition before writing produces the same result ten times over. The two look identical in a single run and differ on backfill day.

## The data boundary between tasks

The official description also states that tasks should not pass large quantities of data between them and that XCom is suitable for metadata. The convention follows from a division of responsibilities: the orchestration platform orchestrates, heavy data processing belongs to external systems, and tasks exchange control information and references rather than payloads.

A large object moving through an inter-task channel degrades serialization, storage and user interface loading, and those costs are unrelated to scheduling. Data belongs in an appropriate location, usually object storage or a warehouse, and the scheduling layer only needs to reference it. When intermediate results can travel only through the scheduling layer, the data plane is usually not well defined; storage and table design deserve attention first.

## Batch characteristics of AI pipelines

Most AI data flows decompose into fetching, cleaning, evaluation, training, export and scheduled reruns. Every stage takes batches in and produces batches out; on failure the batch is recomputed, and no component needs to remember where an individual sample stopped.

Such work matches Airflow's model more closely than it matches Temporal's. The difficulty lies in the number of batches, the depth of dependencies, the completeness of history and the readability of daily results, not in per-record state recovery. Even a lightweight stage such as evaluation behaves this way: compute metrics over a batch of samples and recompute the batch on failure, which is simpler than implementing per-sample checkpointing.

## Criteria and limits

A pipeline can be assessed against five conditions: whether a schedule interval exists, whether historical intervals must be backfilled, whether tasks retry, whether tasks can run repeatedly without harm, and whether heavy data processing lives outside the system. When most conditions hold, the pipeline is a batch pipeline and the shape of a scheduling platform fits. This judgement can be made when the first DAG is written.

If the flow mostly waits on external events, advances step by step on those events, may run across several days and must resume precisely after failure, it belongs to a different class of problem. Forcing a batch model onto it produces nodes that are nominally tasks but actually carry state-machine logic.

## Key points

- Schedule intervals make historical batches first-class objects, so backfill is a continuous requirement.
- Batch identity, expressed through logical dates and data intervals, determines whether backfill results can be verified.
- Idempotency is a design property and a precondition for safe retries, backfills and reruns.
- The scheduling layer exchanges control information and references; heavy data remains in external storage.
- The batch model trades state recovery for repeatability, replayability and operability.
`;export{e as default};