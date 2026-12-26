var e=`---
title: Asset-first orchestration in Dagster
date: 2026-09-09
category: ai-basics
summary: An analysis of Dagster's asset-first model and how its primary questions differ from those of task-oriented orchestrators.
tags: [framework, workflow, orchestration, dagster, architecture]
keywords: [asset-first orchestration, data assets, data lineage, asset freshness, code version]
draft: false
---

Platform health is commonly reported through task outcomes. A successful run means a computation completed as expected, yet it says nothing about whether the core metrics table on the dashboard matches its upstream: the aggregation rule may have changed, the maintainer may have left, and the dependency list may exist only in a rarely edited script. A run record describes a process; a data consumer cares about the state, provenance, and freshness of the product. Dagster starts from that distinction.

Dagster models data assets as first-class objects. It describes itself as an orchestration platform for the development, production, and observation of data assets, covering tables, datasets, machine learning models, and reports. Asset-first orchestration means that the user declares the assets to be produced, their upstream dependencies, and the computation that produces them; the framework materialises them at the right time and records their versions and freshness. The task graph is derived from asset dependencies, and the asset definition occupies the center of the model.

## Assets as the modelling unit

An asset definition has three parts: an \`AssetKey\` that identifies the asset, a set of upstream dependencies, and a function that computes the contents. A function decorated with \`@dg.asset\` computes the contents of the asset, such as a database table or file. Only the compute function is executable code; the other two parts are declarations. Assets reference each other through keys and form a directed acyclic graph, so lineage follows recursively from the declarations:

$$
\\mathrm{Lineage}(a)=\\{a\\}\\cup\\bigcup_{u\\in D(a)}\\mathrm{Lineage}(u)
$$

Here $D(a)$ is the set of direct upstream assets. Adding or changing a dependency is an edit to code, and lineage is reviewed with that code instead of being maintained in a separate diagram. The three parts can also be written as a triple, where the key supplies addressability, the dependencies supply relations, and the function supplies computation:

$$
a=\\left(\\mathrm{key}(a),\\;D(a),\\;f_a\\right)
$$

The \`@multi_asset\` documentation makes the boundary explicit: a function name is not an asset name. A function such as \`my_multi_asset\` is executed when \`asset_one\` or \`asset_two\` is materialised. \`@graph_asset\` follows the same principle, encapsulating several ops and exposing them as a single asset. The object that is tracked, catalogued, and assigned ownership is always the asset; functions, ops, and graphs are the mechanism that produces it and can be replaced.

## Freshness as an explicit state

Success of the last run cannot tell whether data is current. Dagster introduces code versions for this purpose: the \`code_version\` of an asset is a string representing the version of the code that computes it. Each materialisation records the version in effect, and an asset is marked stale when the declared version differs from the recorded one and the asset has not been re-materialised:

$$
\\mathrm{stale}(a)\\iff \\mathrm{cv}_{\\mathrm{recorded}}(a)\\neq \\mathrm{cv}_{\\mathrm{declared}}(a)
$$

The check depends on an explicit declaration. Dagster does not infer code changes automatically; a team must update \`code_version\` when the logic changes. Until it does, the recorded and declared versions remain equal and no staleness is reported. Code versioning is therefore a modelling convention that has to be maintained through review.

When both code versions and input data versions are tracked, materialisations whose versions have not changed can be skipped, avoiding redundant computation. The benefit is saved compute; the cost is that version labels must be accurate, since a wrong label either hides a needed recomputation or triggers an unnecessary one. A successful run and fresh data are separate dimensions: a successful run can still produce outdated data, and a failed run can leave the previous result in place.

## Positioning relative to other orchestrators

| Framework | Its primary question | Dagster's relative position |
|---|---|---|
| Temporal | How stateful processes recover across failures | Focuses on asset lineage, freshness, and governance rather than business-process recovery |
| Apache Airflow | How to schedule DAGs and batch tasks | Focuses on assets; the task graph is a by-product of asset dependencies, not the primary object |
| Prefect | How to write resilient flows more naturally in Python | Focuses on asset modelling and a data catalogue rather than the shortest path from script to production |
| Kestra | How triggers, schedules, and integrations drive automation | Focuses on asset lineage and catalogue governance rather than event-driven automation |

These comparisons concern the primary question, not a feature list. Temporal addresses business processes that must survive failures; Airflow schedules task graphs; Prefect emphasizes writing resilient flows in Python; Kestra emphasizes triggers and integrations. Dagster fixes the subject as what an asset is, who produces it, and whether it remains fresh. The difference is not a ranking, and each route answers a different kind of problem.

## Application boundaries

Dagster fits when asset definitions, lineage, and freshness are the platform's central problem: lineage must be unified across dbt, Spark, and Python; quality checks, schemas, and ownership should attach to data objects; and the team accepts up-front declaration in exchange for long-term governance. The reverse conditions are equally clear. If the most pressing issue is precise resumption of an interrupted process, a stateful workflow engine such as Temporal should be evaluated. If the need is daily scheduling of batch jobs with visibility into completion, Airflow offers a lighter abstraction. Applying an asset model to a workflow with no assets adds a layer without adding information.

Exercise: list the data assets in the system — tables, datasets, models, reports — check whether their lineage and freshness are traceable, and decide whether the principal problem is task scheduling and recovery or asset declaration, tracking, and governance.

## Key points

- Asset-first orchestration shifts the declared object from tasks to data assets; task graphs are derived from dependencies.
- An asset is defined by a key, upstream dependencies, and a compute function; the tracked object is the asset, not the function.
- Freshness is independent of run success and is driven by version declarations that must be maintained explicitly.
- Differences from other frameworks lie in the primary question, and the choice follows the platform's dominant problem.
- The model requires up-front declaration and is a poor fit for workloads centred on process resumption.
`;export{e as default};