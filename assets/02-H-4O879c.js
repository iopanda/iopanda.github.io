var e=`---
title: Five workflow orchestration frameworks across five dimensions
date: 2026-09-09
category: ai-basics
summary: Temporal, Airflow, Prefect, Dagster and Kestra compared on state recovery, scheduling, lineage, event orchestration and developer experience, with a table for elimination.
tags: [framework, workflow, orchestration, matrix]
keywords: [state recovery, DAG scheduling, data lineage, event orchestration, developer experience]
draft: false
---

Summarising a framework in one sentence is easy; deciding with those summaries is not. A matrix exists to mark the one or two dimensions each framework has invested in, so that an exclusion has a basis. Every cell below corresponds to a concrete mechanism rather than an impression.

## Purpose of the matrix

The table maps the five diagnostic dimensions from the previous article onto Temporal, Apache Airflow, Prefect, Dagster and Kestra. All judgements come from the conclusions already established in the five framework analyses; this article consolidates them without introducing new qualitative claims.

| Dimension | Temporal | Airflow | Prefect | Dagster | Kestra |
|---|---|---|---|---|---|
| State recovery | strong: history and mutable state; retries, timers and signals are formal semantics | weak: idempotent tasks plus backfill patch history; this is not state-machine recovery | medium: \`retries\` and \`retry_condition_fn\` are formalised, but it is not a full recovery engine | weak: workflow state recovery is not a design centre | medium: Pause and HumanTask (an Enterprise plugin) persist a paused execution awaiting human resume, but not general state-machine semantics |
| Scheduling model | weak: not a scheduling platform; schedule and timers assist long flows | strong: DAG scheduling, backfill and schedule (introduced in Airflow 2.4; \`schedule_interval\` is deprecated) form the core mental model | medium: deployments and work pools support scheduling, but scheduling is not the focus | medium: schedules, sensors and partitions combine to serve asset updates | strong: schedules and event triggers sit behind one trigger interface |
| Lineage and governance | weak: does not model data assets | weak: a task graph is not asset-level lineage | weak: asset lineage is not the centre | strong: AssetKey, asset checks and owners are first-class objects; column-level lineage is emitted as materialization metadata and viewing it in the UI is a Dagster+ feature | weak: asset modelling is not the core |
| Event orchestration | medium: signals and schedules accept external events, with semantics closer to waiting than broad integration | weak: built around scheduled batches; event-driven work is not the design centre | medium: automations and events cover alerts and responses without pursuing a unified interface | medium: sensors trigger assets from events, serving asset updates | strong: webhook and schedule triggers with a plugin ecosystem; polling and realtime triggers depend on the plugin and version |
| Developer experience | medium: the durable-execution mental model has a cost | medium: mature but heavy, with significant operational burden | strong: decorators wrap existing Python functions; the lowest entry cost | medium: assets must be modelled first, so upfront investment is high | strong: declarative YAML and a no-code editor serve both engineers and business users |

## How strengths are supported

Read the matrix by looking at where strength lands, not by counting strong cells. Each framework is strong on roughly one or two dimensions; the rest are adequate rather than optimal. Sorting by the number of strong cells erases the information that matters.

The mechanism behind a strength matters too. Temporal's state recovery is not strong because it supports retries, but because retries, timers and signals belong to the execution model rather than acting as patches on a flow chart. Dagster's lineage capability follows from treating assets and checks as first-class objects, which lets it answer where an asset came from instead of only whether a task finished.

Medium does not mean mediocre; it means usable but not the design centre. Prefect's scheduling is medium because scheduling is not the first problem it set out to solve, not because its scheduling is deficient. That distinction is operational in selection: an adequate dimension should not drive the decision, or the five frameworks collapse back into the claim that all of them work. When two candidates both sit at medium, return to the primary constraint and check which comes closer to strong there. If neither does, the diagnosis may be wrong or the system may need a combination of frameworks.

## Negative signals and shared capabilities

| System characteristic | Rule out first |
|---|---|
| Mainly stable scheduled batches with no state recovery or asset lineage needs | Temporal, Dagster (examine Airflow, Prefect, Kestra) |
| Primary need is lineage and freshness governance for data assets | Kestra, Temporal (examine Dagster) |
| Business flows that wait days for human approval and compensate across days | Airflow, Dagster (examine Temporal) |
| Existing Python scripts need to become more reliable, with no cross-language or multi-role collaboration | Kestra, Dagster (examine Prefect) |
| Engineers and non-engineers must maintain flows, with unified scheduling and event triggers | Temporal, Dagster (examine Kestra) |

Negative signals are efficient because one piece of contrary evidence removes a candidate. Positive comparison would require showing a framework is better on every dimension, which is practically impossible. Record which signal removed which framework.

All five frameworks support scheduling and retries, so neither has ever been a real dividing line. If they settled the choice, the five would be interchangeable. The divides sit at deeper design centres: how thorough state recovery is, whether the model is a task graph or an asset graph, whether lineage is modelled, how wide event coverage is, and how much developer experience a team trades for capability. When a framework is justified on the ground that it also supports scheduled tasks, the argument applies to all five and does not distinguish them.

## Using the matrix in the selection card

Compare the scores assigned to the system with the matrix to find the closest one or two frameworks, then cross-check with the negative-signal table to see whether any candidate should be excluded. If two candidates remain, state which dimension each comes closer to strong on, relative to the primary constraint. That sentence usually carries more weight than the entire matrix.

The matrix cannot replace the decision. Its guarantee is that no column was overlooked.

## Key points

- Read the matrix by row, fixing the dimension that holds the primary constraint first.
- Strength refers to mechanisms rather than feature boxes; medium means usable but not central.
- Negative signals eliminate candidates through contrary evidence, faster than positive argument.
- Scheduling and retries are shared by all five frameworks and cannot decide a selection.
`;export{e as default};