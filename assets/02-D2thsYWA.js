var e=`---
title: Component responsibilities in Airflow: DAG, operator, scheduler and executor
date: 2026-09-04
category: ai-basics
summary: A breakdown of the responsibilities of the DAG, task, operator, scheduler and executor in Airflow, with the failure signals and ownership questions attached to each layer.
tags: [framework, workflow, orchestration, airflow, dag, scheduler]
keywords: [DAG, operator, scheduler, executor, task orchestration]
draft: false
---

Scheduling behaviour in Airflow is determined jointly by the DAG, task, operator, scheduler, worker and executor. Inspecting a single operator does not explain why a task was never triggered, why it sits in a queue, or why run state disagrees with expectations; those questions belong to the scheduling system wrapped around the graph. Understanding Airflow as a set of task graphs that are planned, triggered, executed and monitored explains more about failures than a list of operator names does.

## Component responsibilities and debugging paths

The DAG defines shape, a task is the smallest unit of execution and retry, an operator is the template from which tasks are constructed, the scheduler sets the pace, and the executor with its workers performs the work. Each component carries characteristic failure signals.

| Component | Responsibility | Typical failure signal |
|---|---|---|
| DAG | Dependency structure and schedule | Graph not discovered, schedule misconfigured |
| task | Smallest execution unit with retry and timeout policy | Single-node failure, abnormal retry count |
| operator | Template for constructing tasks | Parameter errors, incompatible call convention |
| scheduler | Identifies ready tasks and advances runs | Logical date not triggered, scheduling delay |
| executor / worker | Executes task instances | Long queue time, execution environment failure |

This division determines where to look. If no task instance exists, the scheduler and the schedule configuration are the first places to check. If instances exist but queue for a long time, executor concurrency and worker capacity are relevant. If tasks finish but the state is hard to explain, the UI and run records are the appropriate source. Mixing these categories usually results in searching task logs while the task is still waiting to run.

Tasks also should not carry too much internal logic. A node containing hundreds of lines gives the scheduler no visibility into progress, prevents recovery from an intermediate point, and turns the task into a black box. Splitting logic across tasks is what makes retry granularity and observability available.

## Dependency graphs versus domain models

In Airflow a DAG is a task dependency graph, not a business object graph. It answers four questions: which tasks exist, what precedes what, when the graph is triggered, and which nodes in a given run are done, failed or waiting.

This constrains modelling. The graph describes relationships between steps such as download, clean, train and export; entities such as orders, users and inventory belong in code and data models. Mixing the two produces a business process diagram that is hard to read, while the scheduler only consumes ordering constraints.

The schedule is an attribute of the graph, not of individual nodes. Nodes express ordering; time belongs to the graph. This is why tasks in one DAG normally share a cadence, and why staggering them often requires splitting the graph. The same property holds when data partitions are split across multiple DAGs.

## The task as a unit of orchestration and reuse

Airflow authors workflows as code, which makes the task the unit of orchestration. Operators allow one framework to hold very different things: plain Python work, shell or external commands, provider integrations, and AI, ML or data jobs.

The value lies in reuse and consistency. Wrapping a piece of code, a set of parameters and a retry and timeout policy into one unit makes it behave identically across hundreds of DAGs. When each DAG hand-rolls its own calling convention, the same mistake is copied hundreds of times.

Separating graph from task adds another benefit: the graph is shape and the task is content. One task definition can serve several graphs with different cadences, so changing content does not require changing shape.

## The boundary between scheduler and executor

The official documentation states that the scheduler executes tasks on an array of workers while following the specified dependencies. That sentence contains two lines: the decision lives in the scheduler, the execution lives on the worker.

Responsibilities therefore cut cleanly. The scheduler creates task instances for each schedule interval, checks whether dependencies are satisfied and passes ready instances to the executor. The executor and its workers decide where a task runs and how. The interface presents run state. Storage, queues and runtime differences all sit on the executor side, which is why scheduling logic does not need to know whether a task runs in a process, a container or another cluster.

This boundary explains how Airflow extends. Scheduling is its own problem domain; execution can be delegated to multiple backends, and swapping the backend does not modify the graph. Hard-coding machine names and paths into the DAG file blurs the boundary again.

## Task definition and execution interface

The Task SDK README positions the SDK as the interface between DAG authors and task execution logic. The statement indicates that the Airflow ecosystem includes more than the scheduler and is standardizing the definition and execution surfaces of tasks.

Once task definition and execution become stable interfaces, the scheduler, executor and providers can evolve separately instead of being tied to one release. For users, part of the upgrade cost moves from the style of each DAG into the interface layer.

## Ownership and maintainability

A quick test for whether a system needs a scheduling plane is to name its DAGs, tasks, schedule, workers and executor. When all five are identifiable and the main complexity is when the graph advances and how a failed run is rerun, the system belongs to a scheduling plane. When they cannot be named, or the main complexity is state recovery across time, the problem lies elsewhere.

In an implementation, ownership of these five objects deserves clarification earlier than code structure: who maintains the graph, who writes tasks, who sets schedule parameters, who supplies execution capacity, and who reads run state. When ownership blurs, a mature framework functions as little more than an expensive timer.

A DAG is maintainable when its maintainers can answer three questions on sight: how many nodes it has, how often it runs, and which component to inspect when it fails.
`;export{e as default};