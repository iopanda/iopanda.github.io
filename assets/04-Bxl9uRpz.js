var e=`---
title: Multi-framework workflow selection for a course assistant
date: 2026-09-09
category: ai-basics
summary: A course assistant is split into five subsystems, each mapped to a workflow framework, with explicit rationale, handoffs, and re-evaluation triggers.
tags: [framework, workflow, orchestration]
keywords: [workflow orchestration, subsystem boundary, selection matrix, state recovery, data lineage, human approval]
draft: false
---

A course assistant handles live question answering, teacher approval that can wait overnight, scheduled knowledge-base refreshes, offline evaluation, and workflow changes requested by teaching and operations staff. Asking which single workflow framework should cover all of it hides differences between subsystems. This section presents a reviewable procedure: split the system by subsystem boundary, record for each subsystem its dominant constraint, chosen framework, rejected alternatives, and handoffs, then state the conditions that should trigger a review. The resulting record is a selection card.

## Splitting by subsystem boundary

The split follows the type of problem rather than the existing code layout. The system has at least five subsystems:

| Subsystem | Dominant constraint | Framework |
|---|---|---|
| Content review and release approval | Generated material and feedback need teacher approval before release; waits span days and include human decisions | Temporal |
| Knowledge-base and offline evaluation pipeline | Scheduled knowledge-base updates, offline evaluation, Q&A log aggregation, weekly reports | Airflow |
| Retrieval, generation and grading scripts | Reliability of Python scripts for retrieval, model calls, grading feedback, and email | Prefect |
| Knowledge asset governance | Lineage, freshness, and ownership for knowledge-base tables, chunks, vector indexes, and evaluation sets | Dagster |
| Cross-team automation and integration | Student webhooks, teacher and operations notifications, cross-system integration, non-engineer workflow changes | Kestra |

At this granularity, the question shifts from which framework is stronger to which class of failure and coordination the subsystem exhibits.

## Selection rationale and rejected alternatives

Content review and approval goes to Temporal. The dominant constraint is a process that waits on people and external feedback, where a failed step cannot be recovered by a simple re-run. Airflow is rejected because the workload is not stable batch processing. Dagster is rejected because asset lineage is not the issue. Kestra is rejected because the requirement is full state-recovery semantics; a lightweight Pause step or the Enterprise Edition HumanTask does not cover long waits with full workflow history and failure recovery. Temporal's workflow history, timers, and signals support approvals that span days.

The knowledge-base and evaluation pipeline goes to Airflow. Its dominant constraint is a large set of scheduled batch jobs that also need historical backfill and a unified operational view. Temporal is rejected because most failures are resolved by re-running the step and do not need state-machine recovery. Prefect is rejected because this layer already runs stable batch operations, where Airflow's scheduling maturity, operating conventions, and ecosystem fit better.

Retrieval, generation, and grading scripts go to Prefect. The dominant constraint is a large body of existing Python scripts that need retries, concurrency, and observability with minimal changes. Airflow is rejected because the layer has not reached the scale that requires a dedicated scheduling platform. Kestra is rejected because the team is engineer-led and does not need declarative orchestration with multi-role coordination.

Knowledge asset governance goes to Dagster. Its dominant constraint is tracking lineage, freshness, and ownership for the knowledge base, evaluation sets, and model versions. None of the other four takes asset lineage as its design centre. That is a difference in design objective, not a capability defect.

Cross-team automation and integration goes to Kestra. The dominant constraint is needing both schedules and event triggers while letting teaching and operations staff adjust flows themselves. Prefect is rejected because the requirement spans languages and roles. Airflow is rejected because the workload mixes substantial event-driven demand beyond pure batch processing.

Every rejected alternative carries as much information as the chosen framework. Selecting a framework records the class of problem it handles; rejecting others records that other problem classes were checked and found not to apply here. A card that keeps only the final choice cannot be reviewed when requirements change.

## Handoffs between subsystems

The five subsystems have explicit trigger and output relationships.

A student question is received by a Kestra webhook trigger, which starts a question-answering flow. The retrieval, generation, and grading logic called by that flow consists of Python tasks wrapped by Prefect. The knowledge base and vector index read by those tasks are materialized and governed on a schedule by Dagster; in that relationship Prefect is a reader only. If generated content requires teacher approval before release, it moves into a Temporal-driven approval process, which calls back to notify the student after confirmation. Knowledge-base updates, offline evaluation, and weekly reports run on Airflow schedules, and the resulting reports are then pulled by a Kestra schedule trigger for notification fan-out.

The chain shows that the five frameworks occupy different architectural layers: event entry (Kestra), script execution (Prefect), data assets (Dagster), approval state (Temporal), and batch operations (Airflow). They address different layers, so ranking them against one another measures nothing.

## Re-evaluation conditions and maintenance

A selection card is not a one-off document. A review is warranted when content review moves from occasional to frequent and approval rules grow to multi-level approval or timeout escalation; staying on Temporal remains right, and the workflow design needs another pass rather than a framework change. When the retrieval, generation, and grading layer grows to require formal batch operations, such as large historical backfills or several teams sharing a scheduling platform, that is the point to evaluate a move to Airflow. When the team shrinks and non-engineer roles no longer adjust flows, the value of Kestra's multi-role collaboration falls, and consolidating to a lighter framework to reduce operational overhead becomes a reasonable option.

In every case, re-evaluation returns to the method: determine first whether the dominant constraint has changed, then consider whether a new framework has appeared.

The implementation step is one exercise: split the system in the same way and write four lines per subsystem — the dominant constraint, the chosen framework, the rejected alternatives, and the handoffs to other subsystems. Without those four lines, the choice lives only in individual memory; with them, the judgement is traceable and reviewable.

## Key points

- Five subsystems of a course assistant map to Temporal, Airflow, Prefect, Dagster, and Kestra, each owning a different architectural layer.
- A selection card makes every rationale traceable and reviewable rather than naming a single answer.
- Subsystems hand off across event entry, script execution, data assets, approval state, and batch operations.
- Re-evaluation is triggered by a change in the dominant constraint; a new framework is not a sufficient condition.
- Each subsystem record covers the dominant constraint, chosen framework, rejected alternatives, and handoffs.
`;export{e as default};