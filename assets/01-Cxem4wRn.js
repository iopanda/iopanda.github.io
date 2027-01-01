var e=`---
title: Durable execution engines: state models before step orchestration
date: 2026-09-04
category: ai-basics
summary: Durable execution engines place workflow state and recovery semantics inside the execution model, distinguishing them from schedulers that mainly coordinate DAGs and batch jobs.
tags: [framework, workflow, orchestration, temporal, architecture]
keywords: [durable execution, workflow history, mutable state, task queues, state machine, long-running workflow]
draft: false
---

Schedulers solve a consistency problem at the task level: which tasks run, in what order, when they are triggered, and how many times they are retried after failure. A durable execution engine addresses a different question — how the state of one business process is preserved, advanced, and recovered across multiple services and repeated failures. Temporal describes itself in its README as a durable execution platform, and that description points to workflow history and mutable state as the central objects rather than to a DAG editor or a cron table.

## State model and execution model

Most workflow systems answer three questions: which steps run in what order, when they run, and how many retries follow a failure. Those answers sit at the scheduling layer, and once the structure is fixed, the system's expressive scope is largely fixed as well. Temporal's workflow lifecycle and history service documentation changes the subject. Workflow history is the ordered sequence of events appended within a single execution, recording incoming requests, activity completions, signal arrivals, and timer firings. Mutable state summarises that sequence so the system can answer quickly which stage the workflow has reached. Incoming requests, local state updates, history events, and history tasks together form a state transition, persisted transactionally.

Under this model a workflow is no longer equivalent to a cursor over source code. As long as the event sequence survives, the state can be rebuilt, and advancement, replay, and recovery all rely on the same record. History states what happened; mutable state states what is true now; recovery without either degenerates into guesswork. A worker executing workflow code can therefore be replaced or restarted at any time. Determinism is what makes replay sound: workflow code must produce the same decisions from the same history, so external side effects, wall-clock reads, and random values are pushed into activities or dedicated deterministic interfaces.

## The cost of keeping semantics in application code

Business processes rarely finish in one call. They call an external API, wait for a callback, compensate when the callback times out, pause for human approval, and run intermittently for hours or days. A queue, a scheduler, and a database can produce a working prototype. Problems appear as the process grows: state spreads across several tables and recovery logic has no shared criterion; retries mean different things in different modules, either resending a request or rerunning a whole step; timers and compensation logic are scattered, and omissions are hard to see; and no one can prove that a failure will not erase intermediate semantics.

These symptoms share one cause: process semantics live in application code, and the execution system does not understand them. Each module maintains its own small state machine, self-consistent in isolation but lacking a shared event sequence in combination. Temporal moves long-lived state and recovery semantics into the execution model. State advancement gains a single record, recovery gains a shared basis, and compensation stops depending on whether a particular module happened to implement it.

## Boundaries against task schedulers

Compared with Airflow, Prefect, Dagster, and Kestra, Temporal is often evaluated through feature lists, which invites a ranking. A more informative dimension is the first question each system answers.

| Framework | First question | Relation to Temporal |
|---|---|---|
| Airflow | How to schedule DAGs and batch tasks | Starts from long-lived stateful execution |
| Prefect | How to write maintainable resilient flows in Python | A durable engine rather than developer experience alone |
| Dagster | How to organise processes around data assets | Business processes and state recovery |
| Kestra | How to automate around triggers, schedules, and integrations | Execution semantics |

These systems ask about different objects: Airflow asks when a batch of tasks runs and how it turns out, Dagster asks whether data assets are produced correctly, and Temporal asks what state a process is in and what should advance next. With different objects, the range of answerable questions differs, and compressing the differences into one scorecard discards useful information.

## When a durable execution model is justified

A durable execution model is justified when several of the following hold: a single process run lasts hours or days; advancement depends on external signals, events, or human approval; retries, timers, and compensation are core semantics rather than edge cases; restarting from scratch would produce unacceptable duplicate side effects; and the business process or agent has become a stateful system.

The same conditions define the boundary. When a process finishes in minutes and a full rerun is cheap, the history storage, worker management, determinism constraints, and version compatibility costs of a durable execution model often exceed the benefit. Those costs persist, so they belong in the total cost of ownership.

A cheaper test is to list whether the process crosses services, hours, human approval, external callbacks, and retry or compensation paths, then classify the primary problem as task scheduling or durable execution. The list does not decide by itself, but it exposes recovery requirements that tend to stay hidden.

## Key points

- Durable execution engines centre on workflow history and mutable state, treating a workflow as a state machine that can be rebuilt and advanced.
- Continuing after failure requires correct recovery semantics; the ability to rerun a process is not a recovery strategy.
- Hand-assembling queues, cron jobs, and databases fails because process semantics remain inside application code.
- Task schedulers and durable execution engines answer different first questions, so they do not share a single scoring scale.
- Short-lived processes whose reruns are cheap rarely justify the model.
`;export{e as default};