var e=`---
title: Workflow orchestration framework selection: bottleneck diagnosis and elimination
date: 2026-09-09
category: ai-basics
summary: Diagnosing a workflow system's primary constraint across five orthogonal dimensions, then narrowing candidates by elimination rather than feature counts.
tags: [framework, workflow, orchestration, methodology]
keywords: [state recovery, scheduling model, data lineage, event orchestration, developer experience]
draft: false
---

Selection discussions for workflow orchestration frameworks usually begin with a framework name: whether to adopt Temporal or Apache Airflow. Such a question lacks the premises needed to answer it. The five frameworks are not weakened copies of one another; each makes different trade-offs along different dimensions. Placed side by side, their feature lists lose their differences under a checklist, and the conclusion tends to fall back on which product the team already knows. A more productive order is to identify the primary constraint on the system, then eliminate frameworks that do not address it.

## Five diagnostic dimensions

The differences documented in the preceding framework analyses reduce to five orthogonal dimensions covering failure recovery, triggering, data objects, external response, and collaboration.

| Dimension | Question it answers |
|---|---|
| State recovery | Can a failed flow resume under formal semantics, and does it need compensation, idempotency, and human approval across time? |
| Scheduling model | Is the flow driven by a clock, by events, or by both? |
| Data lineage | Is the primary object a task result, or a data asset with dependencies, freshness, and owners? |
| Event orchestration | Must the system react with low latency to file arrivals, queue messages, webhooks, and human decisions? |
| Developer experience | Does the team start from existing scripts, multi-role maintenance, or an upfront modelling investment in exchange for governance? |

Orthogonality means the five dimensions combine freely and cannot be converted into one another. Scheduling and event orchestration are the pair most often confused. The first asks when a flow starts; the second asks whether the flow accepts interruption from outside. A nightly run and a run triggered when a file lands can coexist in one system, yet a single framework may support them to different degrees. Most systems feel real pressure on exactly one dimension and manage on the other four. That dimension is the primary constraint.

## Diagnosis before comparison

After naming the primary constraint, the next step is to test whether it has been overstated. Teams often say they need retries, while most scenarios do not require Temporal-grade state recovery; task-level retries and backoff in Prefect are sufficient. Buying ordinary retry behaviour at the cost of a state machine pays operational overhead for guarantees that will never be used.

$$
d^{*}=\\arg\\max_{d\\in D}\\ \\mathrm{severity}(d)
$$

Here $D$ is the set of five dimensions and $\\mathrm{severity}(d)$ is the pressure the system experiences along dimension $d$.

Once the constraint is confirmed, elimination can begin. If the primary constraint is lineage governance for data assets, Temporal and Kestra leave the table first; their remaining features need no item-by-item comparison because they do not address that problem. With one or two candidates left, examine engineering boundaries: team size, existing stack, operational capacity, and whether non-engineering roles must participate.

Elimination is reliable because the costs are asymmetric. Ruling a framework out needs one contrary observation: it is aimed at a different problem. Ruling one in would require showing it is better on every dimension, which is practically impossible to prove. A selection record should keep each piece of exclusion evidence.

## Limits of ecosystem and benchmark arguments

Ecosystem maturity is a genuine advantage, but it does not replace diagnosis. Star counts and corporate backing do not change a framework's underlying assumptions. Using Airflow for a business process that waits days for human approval leaves every feature present and still requires constant work against the scheduler's assumptions.

Performance claims depend on the scenario as well. Throughput and latency figures are optimised for different problems, so cross-framework comparison outside a workload type yields unstable conclusions. Which framework is faster cannot be answered until the class of problem has been fixed.

## Multiple bottlenecks and combination boundaries

Real systems often have several subsystems stuck on different dimensions. Forcing one framework across all of them compresses every subsystem to a merely acceptable level and obscures what the framework is actually good at. Combining frameworks along subsystem boundaries is more common, provided the boundaries are explicit: which subsystem owns what, where state lives, and whether a failure crosses a boundary. When those boundaries are fuzzy, two frameworks are harder to maintain than one.

## Selection card and records

For the system or a subsystem, mark each dimension high, medium, or low: need for state recovery, scheduling model (batch, event, or mixed), lineage governance, event responsiveness, and priority of developer experience. Then write one sentence stating which one or two dimensions hold the primary constraint. If the sentence cannot be written, at least one of the five dimensions remains unresolved.

A selection decision is a conclusion with exclusion evidence, not a ranking of framework capability. Recording the reasons for exclusion provides evidence that can be reviewed six months later.

## Key points

- The five dimensions are orthogonal; the primary constraint sets the focus of later comparison.
- Exclusion is easier to verify than inclusion, and its evidence should be retained.
- Ecosystem and performance figures matter only after the scenario is fixed.
- Systems with several subsystems should settle boundaries before considering a combination.
`;export{e as default};