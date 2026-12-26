var e=`---
title: "Orchestration framework selection: the first object of each framework"
date: 2026-09-09
category: ai-basics
summary: Comparing Dagster, Temporal, Airflow, Prefect, and Kestra by first object, core mechanism, and boundary, the article frames selection as a question about the subject of the problem.
tags: [framework, workflow, orchestration, dagster]
keywords: [durable execution, asset-first orchestration, task-first scheduling, event-driven orchestration, framework selection]
draft: false
---

Selection discussions about orchestration frameworks often compare feature lists and conclude that the candidates are similar. Dagster, Temporal, Airflow, Prefect, and Kestra all provide scheduling, retries, and a user interface, but the capabilities serve different objects: scheduling serves tasks or assets, and the interface shows run state or data state. Selection therefore turns on the entity each framework treats as its first object.

Dagster is an asset-first data orchestration platform. Temporal is a durable execution engine for long-lived business processes. Airflow treats tasks and DAGs as its first object, Prefect treats the path from existing scripts to production, and Kestra treats events and triggers. The table below lists these differences by first object rather than by feature.

| Framework | First object | Core mechanism | Typical setting |
|---|---|---|---|
| Temporal | Long-lived business processes | Durable execution, compensation, human-in-the-loop | Multi-day waits, human approval |
| Airflow | Tasks and DAGs | Scheduling, backfill, unified operational interface | Large stable batch workloads |
| Prefect | Existing scripts | Decorators around functions | Scripts entering production |
| Kestra | Events and triggers | Declarative YAML, triggers, integrations | General event automation |
| Dagster | Data assets | Lineage, freshness, asset catalog | Cross-tool asset governance |

## Task graphs and asset graphs

Airflow's first object is the task dependency graph. Backfill, schedule interval, and a unified operational interface grew around running tasks on time and re-running what failed. Dagster also supports scheduled runs and backfills, but its task graph is derived from asset dependencies: assets and their upstreams are declared, and execution order is computed rather than drawn.

This changes what re-running a range means. A task-first model re-runs task instances, so failed task instances execute again. An asset-first model rebuilds assets, so when one time partition holds incorrect data, that partition is rematerialised and lineage decides whether downstream follows. The two models end incident investigations in different places: one at "the task instance succeeded", the other at "this data is correct and current".

The asset catalog further changes which questions can be answered. Whether a table can be retired depends on recollection in a system that holds only a task graph; in an asset catalog it can be queried through dependencies, ownership, and the time of the most recent materialisation.

## Script paths and declarative events

Prefect takes the route of minimal change: decorators wrap existing functions, bringing current Python code into production scheduling. Dagster requires assets and their dependencies to be defined first, which raises the upfront cost and returns one catalog across tools plus column-level lineage; output from dbt, Spark, and hand-written Python is described the same way in the same place.

Kestra differs in its medium: flows are described in declarative YAML, with emphasis on trigger conditions and integrations, which suits general event-driven automation. Dagster declares data assets and dependencies in Python, and its sensors, partitions, and backfills serve the production and tracking of assets rather than general event automation.

## Durable execution and process state

Temporal sits furthest from the others. It addresses long-lived business processes, with durable execution, compensation, and human-in-the-loop as core mechanisms, and must answer how a process continues after failing halfway. Dagster must answer what state a dataset is in and does not aim for the formal semantics of process state recovery. Both problems involve state, but the carrier differs: one concerns the life of a process, the other the life of the data.

## Exclusion criteria and selection method

When a process mainly waits for external events, human approval, and compensation across days, Temporal should be evaluated first. When the problem is scheduling and operating a large fleet of stable batch DAGs and asset lineage is not yet pressing, Airflow's maturity is the stronger choice. When a team only needs existing scripts to be more reliable and has not needed an asset catalog or column-level lineage, Prefect has the lower entry cost. When the goal is general event-driven automation in declarative YAML rather than modelling around data assets, Kestra fits better.

These four items are exclusion criteria. The difficulty in selection is not listing Dagster's strengths but confirming whether the problem lies on the axis it covers. Managing a three-step process that advances through external approvals with Dagster produces modelling overhead and a catalog that is never consulted; managing a group of assets that feed each other with a pure scheduler produces recurring disputes about execution order.

Dagster's conditions include: one asset catalog and lineage across dbt, Spark, and Python; quality checks, column structure, and ownership recorded formally rather than left to documentation and verbal agreement; an organisation large enough that "is this data current, who does it depend on, who owns it" requires a queryable answer; and partitioning by time, category, or several dimensions to support incremental processing and historical backfills.

Selection is therefore not a ranking of framework strength but a judgement about the object of the problem: data and its lineage points to Dagster, tasks and their scheduling to Airflow, processes and their state to Temporal, scripts and their route to production to Prefect, events and their triggers to Kestra. The premise is that the question is stated correctly; when it is not, each later layer of abstraction pays for a problem that does not exist.

## Key points

- All five frameworks provide scheduling, retries, and an interface; the difference lies in the first object and in whom the capabilities serve.
- Airflow treats the task dependency graph as its first object, while Dagster derives the task graph from asset dependencies, which changes re-run semantics.
- Prefect integrates existing scripts with minimal change, and Kestra expresses event-driven flows with declarative YAML and triggers.
- Temporal addresses process state recovery and Dagster addresses data state and lineage; the two are not substitutes.
- Selection should identify the object of the problem before evaluating frameworks; Dagster fits when asset governance is the primary complexity.
`;export{e as default};