var e=`---
title: Data and evaluation pipelines in a course teaching assistant backend
date: 2026-09-04
category: ai-basics
summary: A course teaching assistant benefits from Airflow for scheduled knowledge refresh, offline evaluation, log aggregation and reporting, while approval flows belong to a different model.
tags: [framework, workflow, orchestration, airflow]
keywords: [batch orchestration, offline evaluation, knowledge base update, backfill, idempotent tasks]
draft: false
---

A course teaching assistant appears to the outside world as a conversation: a student asks, a model answers, a teacher samples the replies. Behind that interaction sits another set of jobs. The knowledge base is refreshed as lecture notes change, question logs are aggregated by day, offline evaluation is rerun periodically, weekly reports are produced on time, and training data for the next round is prepared in advance. None of these jobs needs real-time response, and all of them need to finish reliably on a cycle. That workload determines where Airflow belongs in the system.

This section uses a course teaching assistant as a case study to examine the fit conditions for Airflow, the layering that keeps responsibilities separate, and the constraints introduced by idempotency and historical backfill. The central conclusion is that the system's primary subject is batch orchestration rather than a long-lived business state machine; keeping approval flows out of the scheduling layer reduces complexity on both sides.

## The nature and boundary of the backend workload

If the teaching assistant is treated as an ordinary business system, approval flows such as leave requests or syllabus change sign-off tend to be pushed into the scheduler. An instance of those flows may last for days, wait for human confirmation and require compensation for completed work after a failure. Their core requirement is durable execution, a different model from scheduling.

Airflow fits the other class of work: data ingestion, evaluation, training preparation, content refresh, offline reporting and periodic quality checks. These pipelines occur on a cycle, their batches are independent, and a failure can be redone as a whole batch. The key questions are whether the timer is accurate, whether history can be recomputed, whether faults are visible and whether repeated execution produces the same result. Signals and compensation are not the main concern.

## Fit criteria

Five signals indicate whether a course teaching assistant suits Airflow: the system needs to refresh the knowledge base on a schedule; it needs periodic offline evaluation; it needs to aggregate question logs and feedback into reports; it needs to rerun data processing and evaluation over a date range; and the overall problem resembles a data and operations pipeline rather than a stateful business process.

The fourth deserves attention because "rerun a range" is an architectural constraint rather than an operational convenience. Every run must carry a batch identity, or "recompute 1 March to 15 March" cannot be expressed as an executable request. Airflow records that identity through the DAG run and its logical date, which makes backfill a first-class operation. The inverse also holds: if the main complexity lies in a conversation that spans many turns, pauses for human intervention and must resume precisely after a failure, the problem is state rather than batches, and Airflow only splits one state machine into a dozen tasks.

## A four-layer structure

An implementation can be organised into four layers so that responsibilities do not bleed into one another.

| Layer | What goes there |
|---|---|
| DAG layer | knowledge refresh, evaluation, reporting, training preparation |
| Task layer | fetch, clean, chunk, evaluate, export, notify |
| Scheduler layer | timed triggers and backfill |
| Ops layer | Grid, Graph and Home for long-term operation |

The DAG layer states which recurring jobs exist and in what order they run. The task layer describes one step and aims to keep it idempotent. The scheduler layer owns cadence and history, and the ops layer makes the state readable. When layers overlap, readability is the first casualty: a DAG file that combines business logic, parameter assembly and SQL becomes hard to maintain within a few months.

The knowledge refresh pipeline illustrates the division. A typical sequence fetches new lecture material, cleans it into structured chunks, writes the chunks into the knowledge base, triggers a small evaluation to confirm that retrieval has not regressed, and sends a notification. Each step can be rerun on its own, and a failure in the last step does not damage data that has already landed. Evaluation has a similar structure: it takes a fixed sample, produces a set of metrics, and repeating the run does not change the result, so a historical rerun only requires the interval parameters.

## Idempotency and historical backfill

Of the four fit questions, idempotency is the one most often skipped. Anywhere data is written, the result of a repeated execution must be established first: an additional record, or an overwrite under the same key. Writes to the knowledge base can deduplicate by document identifier or overwrite by version; writes to evaluation results can overwrite by batch partition. Historical backfill amplifies the effect of idempotency. A range rerun can start several instances that write to the same table concurrently; without partition isolation or serialisation constraints, completion order determines the final content. Heavy computation also belongs in an external system, with the scheduler passing references and triggers rather than moving raw data; otherwise the cost of deployment, failure recovery and performance tuning grows with the scheduler's scope.

## The trade-off against durable execution

Temporal fits long-lived state machines more closely: waiting, timers, external signals and resuming from a failure point are central to its model. The primary subject of the teaching assistant backend, however, is scheduled batch processing, historical reruns, evaluation and data pipelines, and a unified operating view. Those requirements do not depend on durable execution; they need the ability to lay history out over time.

The main risk in tool selection is applying a strength to a problem that does not need it; a mature capability does not replace an analysis of the problem's primary subject.

## A fit card and conclusion

Before building, a fit card can answer four questions: which tasks run as scheduled batches; which need range backfill; which tasks must be idempotent; and which heavy processing belongs to an external system. The third question determines the safety of repeated execution, and the fourth determines the weight of the deployment. The conclusion is a single sentence: the main complexity of the teaching assistant backend is batch orchestration or durable execution. Once that sentence is written down, the selection rarely remains controversial, and DAG and data partitioning can proceed from it.
`;export{e as default};