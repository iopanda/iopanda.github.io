var e=`---
title: "Orchestration primitives and deployment layers in Prefect"
date: 2026-09-09
category: ai-basics
summary: How flow, task, state, deployment and work pool divide responsibilities in Prefect, and how PrefectFuture makes concurrency explicit.
tags: [framework, workflow, orchestration, prefect, state, deployment]
keywords: [flow and task, flow run state, PrefectFuture, deployment, work pool]
draft: false
---

Prefect organizes flow, task, state, deployment and work pool into a chain that runs from function definition to remote execution. A decorator adds state tracking, a deployment makes the flow schedulable and remotely triggerable, and a work pool determines where it actually runs. The layers can change independently. Understanding their boundaries is a prerequisite for diagnosis: the layer that failed decides whether the investigation concerns code, run metadata or cluster infrastructure.

## Flow and task responsibilities

A flow composes work into a workflow and is defined as a decorated Python function. The decorator adds parameter validation, retries and timeouts, and tracking of execution metadata; state is recorded for each state the flow enters. Ordinary scripts would need argument checks, retry loops and run logs written by hand. The decorator collects those concerns into one layer.

The smallest useful flow is a function. The documentation notes that flows "do not need to call other Prefect tasks or flows, but they can", so orchestration can be added later. A flow is therefore not a dependency graph maintained by hand. Calls live in the function body, the execution graph is produced at runtime, and changing a call site does not require updating a second description.

A task is defined by the documentation as "quick, cacheable, retryable, have transactional semantics and are easy to run concurrently". It is the single-step execution unit with retry, caching and transactional semantics, typically wrapping an external call, a data transformation or a reusable computation.

## Nested flows and run states

A flow can call tasks, and it can call another flow. The latter produces a nested flow run: "Nested flow runs block execution of the parent flow run until completion", and each nested run starts its own task runner and shuts it down at the end. Orchestration is layered accordingly. The flow manages the context of one run, the task manages single-step execution semantics, and the nested flow manages reuse at a coarser grain. The layering improves composability and raises diagnostic cost: a failure investigation must first distinguish a failed step, an unreached step and incorrect context. Because the nested call is blocking, the parent waits; asynchronous child execution requires a different mechanism.

The state lifecycle of a flow run passes through Scheduled, Pending, Running and Completed, and can end in Failed, Cancelled or Crashed. A server and its clients expect a flow run to reach a terminal state. When execution is interrupted by manual cancellation, deletion or the disappearance of the host infrastructure, the run may remain in a non-terminal state such as Running. Such a run is called a zombie flow run. The term describes a record that has lost contact with its executing process; a legitimately long-running flow is not a zombie.

Final state determination depends on the flow function's return value and exceptions. "If an exception is raised directly in the flow function, the flow run is marked as \`FAILED\`", while returning a future, a state or an ordinary object invokes separate final-state rules. If an inner task fails but the flow function returns normally, for example after a \`try/except\` catches the error, the flow run may still be marked successful. Fault-tolerance design must account for that boundary; otherwise monitoring reports success while the data is wrong. Defining partial failure as success is a valid choice when stated explicitly.

## Futures and explicit concurrency

By default, a direct task call is synchronous and blocks the caller. Concurrent execution requires \`.submit()\` to send the task to a task runner, which returns a \`PrefectFuture\`. Three properties matter. Passing the future to a downstream task makes Prefect wait automatically and pass the resolved value. Calling \`.result()\` retrieves the result directly, blocks, and raises on failure by default unless \`raise_on_failure\` is disabled. A \`PrefectFuture\` must be resolved before the flow or task returns, through \`return\`, \`.wait()\`, \`.result()\`, or helpers such as \`wait\` and \`as_completed\`.

These semantics make concurrency an explicit choice. Writing \`.submit()\` declares that a section should run in parallel, and mandatory resolution prevents the common defect where work is submitted, the flow returns, and the task hangs with neither result nor error.

## Deployments, work pools and workers

A deployment is a server-side representation of a flow. It stores metadata about "when, where, and how a workflow should run", and "Deployments do not contain code definitions". The naming rule is "Flow names describe **what** a workflow does; deployment names describe **how, where, or when** it runs". One flow can carry several deployments and thus go live under different schedules and parameter sets.

The actual execution location is determined by the work pool and worker. A work pool is "a bridge between the Prefect orchestration layer and the infrastructure where flows are run". Hybrid or pull work pools need a worker, described as "a client-side process that checks for scheduled flow runs in the work pool that it matches". Push or Prefect-managed work pools need no worker; Prefect or cloud serverless infrastructure executes the run directly.

The three-layer split makes flow code, run metadata and execution infrastructure independently replaceable. Moving the same code from a local machine to Kubernetes changes the deployment and the work pool, while business logic remains untouched. Deployment count also grows naturally: quarterly and per-minute runs differ in time, location and parameters, and those differences belong to the deployment layer.

## Key points

- A flow manages run context and state tracking; a task provides retry, caching and concurrency semantics; a nested flow blocks its parent and enables reuse.
- A flow run's final state follows the function's return value and exceptions, so a failed task need not fail the flow run.
- \`.submit()\` returns a \`PrefectFuture\`; concurrency is explicit, and futures must be resolved before return.
- A deployment stores run metadata, while the work pool and worker determine execution infrastructure.
`;export{e as default};