var e=`---
title: Workflow frameworks across four business scenarios
date: 2026-09-09
category: ai-basics
summary: Matching five workflow frameworks to four scenarios, namely long-running business flows, data pipelines, AI automation and asset platforms, with a lookup table.
tags: [framework, workflow, orchestration, scenarios]
keywords: [long-running business flow, data pipeline, AI automation, asset platform, data lineage]
draft: false
---

The matrix in the previous article was written from the framework side. On the system side, the question changes to which scenario the system belongs to. Scenario identification is valuable because most bad selections become visible at that step. Treating a business process that waits days for human approval as scheduled batch work places every later comparison on a false premise.

The scenarios each framework handles best reduce to four: long-running business systems, data pipelines, AI automation, and asset platforms. These four correspond to four primary constraints rather than four technology stacks.

## The role of scenario filtering

A scenario is a coarser filter than a framework. There are five frameworks and five abstract dimensions, and combining them quickly loses focus; there are four scenarios, and teams usually have direct judgement about the shape of their business. Describing the system as a process that awaits approval across departments is easier and more accurate than describing a need for durable execution.

Scenarios can also mix. When a system shows both pipeline and asset-platform characteristics, the usual conclusion is that its subsystems need separation rather than that a compromise framework should be found.

The cost of misidentifying the scenario is that a directional error surfaces only during implementation. When re-running the whole flow duplicates notifications and payments, the problem is no longer whether the scheduled job is stable but whether recovery semantics exist. By then, changing the framework is expensive.

## Long-running business systems

The signature is a flow lasting hours to days, waiting mid-way for an external callback or human approval, and failing at a step that cannot simply restart from zero, so recovery or compensation must be meaningful. The subject here is whether the process remains correct after waiting, failing and compensating, which points to Temporal. Once a course-assistant system acquires cross-approval, asynchronous feedback and multi-stage handling, it falls into this category, the main domain of durable execution.

When human approval appears only occasionally and full state-machine semantics are unnecessary, Pause and HumanTask in Kestra cover lighter approval flows; HumanTask is an Enterprise plugin, so availability depends on version and licence. Applying a state-machine execution model to a light scenario can produce complexity that no one is willing to maintain.

## Data pipelines and AI automation

A data pipeline has a fairly stable task graph, repeats at a scheduling interval, needs backfill for historical data, and depends on a shared interface for operations and troubleshooting. Airflow is the main choice here. Knowledge-base updates, offline evaluation, log aggregation and scheduled reports belong to this category, whose subject is how a stable batch task graph is scheduled and operated rather than state recovery or asset lineage. When the team is small, mature operations tooling is not yet required, and the pipeline is essentially a set of Python scripts, Prefect is the lighter starting point.

AI automation divides into two branches. A team already writing Python scripts for generation, grading and retrieval needs retries, caching and event alerts without adopting a heavy platform first; the core requirement is upgrading existing scripts into production workflows, which points to Prefect. Automation that spans languages and teams, where non-engineering roles can adjust flows, covers notifications, approvals and third-party integrations; the core requirement is unified scheduling, event-driven work and multi-role maintenance, which points to Kestra.

Both needs often appear in the same AI automation system. This shows that AI automation is not a scenario a single framework can cover, and the sub-problem must be classified as either script reliability or cross-role event collaboration. A team adding retries to a grading script in the morning and designing an approval flow for operations staff in the afternoon has two real needs, but they are not the same problem.

## Asset platforms

This scenario replaces the subject entirely with data assets. The core objects are tables, vector indexes, evaluation sets and model versions, tracked across tools for dependencies, owners and field structure, with data-quality checks promoted into formal blocking gates. Dagster corresponds to this scenario. Knowledge-base chunks, vector indexes and evaluation datasets are assets requiring governance, and the question is whether an asset is fresh, what it depends on and who owns it, not task scheduling or flow recovery.

A simple test is whether the first response to a problem is to check which task failed or to check why the data is wrong. The former is a pipeline perspective, the latter an asset perspective.

## Scenario lookup table

| Scenario | Primary constraint | First choice |
|---|---|---|
| Long-running business system | state recovery, human approval, multi-day compensation | Temporal |
| Data pipeline | scheduled batches, backfill, operational visibility | Airflow |
| AI automation (script reliability) | script upgrades, retries, caching, event alerts | Prefect |
| AI automation (cross-role collaboration) | unified scheduling, event triggers, multi-role maintenance | Kestra |
| Asset platform | lineage, freshness, data governance | Dagster |

A course-assistant system has long approval flows, a scheduled evaluation pipeline, script-reliability needs, cross-role automation and data asset governance at once. Five sub-problems coexist in one system, forming the complete selection card in the next article.

The next step is to split the system into subsystems, compare each against the lookup table, mark its scenario and corresponding framework, then write one sentence on whether the system is a single scenario or needs several frameworks along subsystem boundaries.

When the scenario is identified correctly, the later comparison is between genuine candidates. When it is wrong, any amount of care only ranks options in the wrong direction.

## Key points

- Scenario filtering is a coarser and earlier filter than framework comparison.
- The four scenarios correspond to four primary constraints rather than four stacks.
- AI automation must be split into script reliability and cross-role event collaboration.
- Systems spanning several scenarios should combine frameworks along subsystem boundaries.
`;export{e as default};