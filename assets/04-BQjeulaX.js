var e=`---
title: "Asset governance: quality gates, metadata, and column-level lineage"
date: 2026-09-09
category: ai-basics
summary: Dagster's unified control plane combines asset checks, metadata and tags, and column-level lineage, with asset modelling cost as its engineering boundary.
tags: [framework, workflow, orchestration, dagster, governance, observability]
keywords: [asset checks, blocking quality gates, column-level lineage, asset catalog, ownership metadata]
draft: false
---

Dagster's README lists a unified control plane as a key feature and summarises it as observability, diagnostics, cataloging, and lineage: metadata centralised in one tool. The phrase resolves into three mechanisms. Asset checks test whether the data satisfies declared constraints. Metadata, tags, and owners describe what the data is and who answers for it. Column-level lineage records where it came from. All three attach to the asset definition rather than to a particular run, and that attachment determines where governance information is stored and how long it lives.

The scope here covers the definition and behaviour of those mechanisms, their difference from task-oriented schedulers, and the cost boundary of asset-first modelling. The central claim is that the control plane's value comes from recording governance state on the asset; the price is modelling effort, which pays back only when the catalog, gates, and lineage are actually queried and maintained.

## Asset checks as materialisation gates

An asset check is a test of a specific property of a data asset. The documentation names three typical cases: confirming that a column contains no null values, verifying that a tabular asset adheres to a declared schema, and checking whether an asset's data needs refreshing. The first two address correctness, the third freshness; checks are therefore not limited to numeric validity.

The \`blocking\` argument determines whether a check can stop the pipeline. With \`blocking=True\` set on \`@asset_check\`, a check that fails at ERROR severity prevents dependent assets from being materialised in the same run. In the documented example, a failed \`orders_id_has_no_nulls\` check leaves the downstream \`augmented_orders\` asset unbuilt. By default \`blocking\` is \`False\`: the run continues, downstream assets still materialise, and the check result appears in the interface and run history, where Dagster+ can be configured to notify on failure. The strength of the gate therefore comes from explicit configuration rather than from the existence of the check.

This differs from quality checks kept in scripts, notebooks, or a review checklist in two respects. The check belongs to the asset definition, so its failure is tied to a materialisation and thereby to downstream materialisations; the missing piece is configuration, not integration. A failure is also a blocking point in the execution graph, which truncates the propagation path at the source instead of relying on a person to relay a verdict. Asset checks express locally decidable properties such as nulls, schema, and row counts. Cross-asset business rules still require metrics or a dedicated testing layer, and asset checks should not be assumed to cover every dimension of data quality.

## Metadata, tags, and ownership

Owners identify the responsible party, either an email address or a team name prefixed with \`team:\`; in Dagster+, configured owners can receive alerts about the asset. Tags are key-value pairs, described in the documentation as the primary way to organise assets in Dagster, for example \`{"domain": "marketing", "pii": "true"}\`, and the asset catalog can search and filter on them. Metadata is finer-grained and split into definition-time and run-time: definition metadata is fixed with the code, while run-time metadata is written on each materialisation and stored as a time series, which is what makes trends in row count or bytes visible.

The distinction is one of lifetime. Run records are subject to retention: logs, durations, and alerts disappear when the policy expires. An asset that keeps being materialised accumulates its owners, tags, and run-time metrics. The former answers what happened during a specific execution; the latter answers who owns a dataset now, how it is structured, and whether it is still growing. The asset catalog is valuable because it organises the second class of information into something queryable, rather than showing only the latest run.

## Column-level lineage and source references

Field structure and field-level lineage are expressed through metadata keys: \`dagster/column_schema\` records the column structure, and \`dagster/column_lineage\` records which upstream columns a given output column depends on. Dagster+ visualises and navigates column lineage in the asset catalog. \`dagster/code_references\` links an asset to the source that produces it, either a local file path or a GitHub or GitLab URL, so the interface can jump to the lines of code behind a computed column. Integrations such as dbt populate some of this metadata automatically, which reduces manual annotation; coverage depends on the integration and on how the assets are modelled.

Relative to task-oriented schedulers such as Airflow, the difference lies in the object observed. Airflow observes the run: success, failure, duration, retries. Dagster observes the data state: structure, lineage, ownership, freshness. The first leads to an execution and its task instances; the second can follow column-level lineage to an upstream column and then to the code that produced it. The two are not substitutes: a scheduler records execution, the asset model records data state, and a complete incident investigation usually needs both.

## Modelling cost and boundaries

Asset-first modelling is not free. The first cost is paid during modelling: asset boundaries, dependencies, and partitioning must be decided, which is overhead for a one-off script or a quick prototype. The second appears when the process shape does not match: when a workflow is a sequence of side effects, such as sending messages or waiting for external approval, and does not produce a dataset that needs long-term maintenance, ops and jobs or a lighter scheduler are more direct. The third is paid in maintenance: information in the catalog must be accurate. A wrong owner sends alerts to the wrong people, and carelessly applied tags turn filters into noise. Automated integrations fill only part of the picture; the rest depends on an organisation continuing to maintain the inventory.

Dagster therefore fits data and analytics engineering teams that need one asset view across dbt, Spark, and Python; that need quality gates, column structure, ownership, and lineage recorded formally rather than documented by convention; and that have reached a scale where "who owns this data, is it current, what does it depend on" requires an answer that can be looked up.

The converse is equally clear. When the main problem is state recovery in a long-lived business process, Temporal's durable execution semantics are more direct. When the main problem is scheduling and operating a large fleet of stable batch DAGs and asset lineage is not yet pressing, Airflow's maturity is more cost-effective. When the team only needs existing scripts to be more reliable and has not reached the point of needing a catalog and column-level lineage, Prefect has the lower entry cost.

## Key points

- Asset checks bind quality and freshness constraints to asset definitions; with \`blocking=True\`, a failure at ERROR severity stops downstream materialisation, and by default it does not.
- Owners, tags, and metadata attach to the asset and outlive run records; run-time metadata is stored as a time series.
- Column-level lineage and source references let an investigation move from an asset to an upstream column and then to the code that produced it.
- Asset-first modelling pays off only when an organisation maintains the inventory; pure side-effect workflows and lightweight scripts are weak fits.
`;export{e as default};