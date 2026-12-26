var e=`---
title: "Dagster layers: assets, ops, jobs, and resources"
date: 2026-09-09
category: ai-basics
summary: The responsibilities of assets, ops, jobs, and resources in Dagster, and how asset definitions produce initial lineage.
tags: [framework, workflow, orchestration, dagster, assets, lineage]
keywords: [data assets, ops, jobs, resources, data lineage, layered architecture]
draft: false
---

In Dagster's documentation, asset, op, job, and resource appear side by side with different responsibilities. The asset layer describes the data objects that should exist and what they depend on; ops carry computation; jobs bind computation to an executor; resources provide access to external systems.

Day-to-day work is expressed in assets. An asset declares the identity, provenance, and computation of an output. Ops and jobs are the execution machinery, and resources supply the external systems connected at runtime. Reverse that order and the code still runs, but the mental model drifts: asset decisions get discussed as execution configuration, and execution failures get investigated as data-definition problems.

## Parts of an asset definition

An asset definition has three parts: an \`AssetKey\`, upstream dependencies, and a compute function. The \`AssetKey\` is a handle for referring to the asset, its address in the system. The dependencies identify the sources, and the function determines how the contents are computed. Only the function is executable code; the rest is declaration, which can be written as a triple:

$$
a=\\left(\\mathrm{key}(a),\\;D(a),\\;f_a\\right)
$$

The \`@multi_asset\` documentation states explicitly that \`my_multi_asset\` is a function name, not an asset itself; materialising \`asset_one\` or \`asset_two\` executes \`my_multi_asset\`. \`@graph_asset\` follows the same idea and encapsulates a series of operations, exposing them as a single asset. A pipeline can contain several internal steps while presenting one asset to the outside.

A multi-asset function shows the boundary most clearly: one function produces three tables, each with its own key, each individually materialisable, each connecting to different downstream assets, all sharing a single execution. If the function were the tracked object, records would collapse into "which script ran", and neither the last update time of a table nor a recomputation of a single table could be answered.

## Ops and jobs

Dagster defines ops as the core unit of computation in Dagster and states that the computational core of an asset definition is an op. The computational core of an asset is an op, which connects the two layers. Collections of ops form graphs, and graphs are bound through jobs to an executor that runs them in one process or distributes them across a cluster. The docs state:

> Collections of ops - called graphs - can be bound via jobs to an appropriate executor for single-process execution or distribution across a cluster.

Ops and jobs carry execution. A design review discusses where a table comes from, what it depends on, and who owns it, which is asset-layer language. An incident review asks which op failed in this run and which machine the executor placed it on, which is execution-layer language. Using one layer's vocabulary for the other's problem produces conclusions that sound reasonable and cannot be acted on.

## When to bypass the asset API

Official guidance is explicit: teams just starting with Dagster are strongly advised to use assets rather than ops to build their data pipelines. New projects should not start from ops.

The op and job documentation serves a different audience: Dagster users who need to manage existing ops, or who have complex use cases. Three situations recur. A pipeline was written with ops years ago and must be maintained. Finer execution control is required, such as op hooks, op retries, or dynamic and nested op graphs. Or the process does not produce a data asset at all but runs a sequence of side-effecting actions.

The third case is easily overlooked. Sending notifications, calling an external API, or clearing a cache produces no addressable data object; forcing it into an asset leaves no key and no freshness semantics. Writing an op for such a process is more accurate.

The cost of maintaining a legacy pipeline also deserves assessment. Without asset declarations, bringing the code into an asset catalogue requires adding keys, declaring dependencies, and separating side effects from computation.

## Resources and environment differences

A resource is defined as objects used by Dagster assets and ops that provide access to external systems, databases, or services. Its central purpose is environment switching: plug in different implementations in different environments. Local development connects to a lightweight database while production connects to Snowflake or BigQuery, with no change to asset or op code; only the injected implementation changes. Resource configuration is visible in Dagster's configuration and launch surfaces. Whether the resource layer is complete shows in the business code. Scattered \`if env == "prod"\` branches indicate that it is not. Connection strings, credentials, timeouts, and retry settings belong in resource definitions or configuration, while business functions declare the capability they need without caring whether the backing store is local SQLite or a cloud warehouse.

## Dependencies as initial lineage

An asset definition carries upstream dependencies by construction, so writing \`@dg.asset\` already declares a lineage graph. There is no separate "who produced whom" diagram to maintain and nobody has to remember to update it: dependencies and computation live in the same file, a dependency change is a code change, and both pass through the same review.

This is the cheapest part of the asset-first model. Lineage is a declarative by-product rather than extra documentation. Field-level lineage, an asset catalogue, and ownership records still require later work, but first-version lineage arrives with the definition and cannot drift away from the implementation.

Exercise: list the data assets that should be tracked and the internal compute steps that should remain in ops, then judge whether environment differences have been removed from business code or still live in conditional branches.

## Key points

- An asset definition consists of a key, upstream dependencies, and a compute function; only the function is executable.
- Ops are computation units, and jobs bind them to an executor.
- New projects centre on assets; legacy op pipelines, fine-grained execution control, and pure side-effect processes can stay on ops.
- Resources separate external-system implementations from business logic and allow per-environment substitution.
- Declared asset dependencies are first-version lineage, maintained with the code.
`;export{e as default};