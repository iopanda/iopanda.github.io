var e=`---
title: Workflow orchestration framework selection: the primary problem behind five frameworks
date: 2026-09-09
category: ai-basics
summary: Comparing Temporal, Airflow, Prefect, Dagster and Kestra by the problem each treats as primary, and why a feature matrix cannot capture the difference.
tags: [framework, workflow, orchestration, kestra]
keywords: [workflow orchestration, durable execution, DAG scheduling, data assets, event-driven automation, framework selection]
draft: false
---

A common approach to choosing an orchestration framework is to fill in a feature matrix item by item. The result is usually that all five candidates pass every check, so the one with the most ticks wins — typically the best-known name. Six months later problems surface without an obvious source.

The source is that these frameworks give different answers to the question of what comes first. That primary problem sets the skeleton of the framework and accounts for most of the friction encountered later. This section compares the five from that angle.

## The primary problem and the architecture it sets

Temporal's primary problem is how a process recovers reliably after failure. It targets long-lived business processes, with state recovery, compensation and formal semantics for human-in-the-loop steps. Durable execution means the process may terminate at any moment while its state and memory survive. The cost is a development model that requires deliberate study; Kestra's positioning documentation calls engines of this kind too heavy or too developer-centric for broad company-wide adoption. The assessment has an interest behind it, but its direction holds: authors of flows need to understand a state-machine execution model.

Airflow's primary problem is how a task graph is scheduled and operated reliably. The DAG is its central abstraction, and more than a decade of work on schedulers, retries, backfills and operational interfaces sits around it. Its strength is the maturity and ecosystem of batch scheduling. Its limitation is equally clear: a steep learning curve and heavy operational burden make it a platform led by engineering teams, which business staff generally neither need nor are able to edit.

Prefect's primary problem is how a script becomes a production workflow with the smallest possible change. The \`@flow\` and \`@task\` decorators wrap existing functions and bring retries, caching and observability with them. It serves teams already writing Python and offers the shortest path, at the price of language binding: the boundary of a workflow is essentially the boundary of Python.

Dagster's primary problem is how data assets are declared, traced and governed. It models assets rather than tasks, with asset lineage, freshness and a data catalog as core capabilities. If the real concern is where a table's data comes from and how current it is, Dagster is the most direct of the five.

## Kestra's position and the contrasts

Kestra's primary problem lies elsewhere: how scheduling and event-driven automation unify behind one declarative interface that supports several roles working together.

It does not start from durable execution, code-first DAG scheduling, in-place Python script upgrades or asset-first governance. It is an event-driven orchestration and scheduling platform in which one YAML definition holds both schedules and events, tasks can be implemented in Python, Node.js, R, Go or Shell, and the YAML editor, the no-code editor and the AI Copilot all edit the same flow.

Against Temporal, Kestra's approval features — \`Pause\` in the open-source edition and \`HumanTask\` in the enterprise edition — are real, but the aim is broad cross-team coverage rather than deep, specialized state recovery. Against Airflow, it lowers the threshold enough for business staff to participate in definitions. Against Prefect, it binds no single language, because tasks are plugin calls. Against Dagster, it models no data assets; scheduling, events, approval and integration are unified in one declaration.

| Comparison | Its center of gravity | Kestra's center of gravity |
|---|---|---|
| Temporal | deep, specialized durable execution | broader cross-team automation coverage |
| Airflow | a code-first heavy platform | declarative, low-threshold, multi-role collaboration |
| Prefect | in-place upgrades of Python scripts | a language-agnostic declarative interface |
| Dagster | asset lineage and governance | unified scheduling and event automation |

No row in the table judges capability. Each expresses a shift in design emphasis, which is also why a feature matrix yields little: both sides can tick the boxes, and the difference lies in where the weight goes.

## Selection boundaries and misuse

Working backward is usually faster. If the core problem is waiting on external events for long periods with deep state recovery and compensation, Temporal fits better; expressing such branches inside Kestra remains awkward.

If the team is entirely engineering-led and values a mature batch ecosystem and accumulated operational experience, Airflow still has an advantage. Ecosystem maturity is worth little in quiet periods and a great deal during failures.

If the only goal is to make existing Python scripts more reliable, without cross-language tasks or non-engineering editors, Prefect has the lower threshold. There is no need to unify for the sake of unifying.

If the core requirement is asset lineage and governance rather than scheduling and event automation, Dagster's model fits better. Maintaining lineage by hand inside Kestra amounts to using a scheduler as a metadata system.

A related misuse does not involve choosing the wrong framework but drifting from its design goal: treating Kestra as a general script container, with all logic in one enormous flow and dozens of tasks in a straight line. This yields neither plugin-based integration gains nor the precondition for multi-role collaboration, because that YAML is usually legible only to its author.

## Conclusion

The five frameworks answer five questions: how a process recovers reliably across failure, how a task graph is scheduled and operated, how scripts become workflows with minimal change, how data assets are declared and governed, and how scheduling and events unify behind one interface.

Selection depends on locating the layer where complexity concentrates — across time, state or failure modes. When it concentrates in recovery semantics, choose a state engine; in scheduling operations, a scheduling platform; in the split between languages and roles, a unified entry point. If the location cannot be stated in one sentence, the system is probably not yet at the point of changing frameworks.

## Key points

- The five frameworks differ in their primary problem; feature coverage cannot explain architectural tradeoffs.
- Durable execution, batch scheduling, script upgrades, asset governance and a unified entry point correspond to five kinds of complexity.
- Selection should follow the complexity layer of the system, not the visibility of the framework.
- Treating an orchestration platform as a general script container sacrifices both integration gains and collaboration value.
`;export{e as default};