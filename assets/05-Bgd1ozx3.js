var e=`---
title: "A course assistant system: modelling knowledge base and evaluation data as assets"
date: 2026-09-09
category: ai-basics
summary: Using a course assistant system, the article models knowledge base chunks, vector indexes, evaluation sets, and model versions as governed assets with partitions and gates.
tags: [framework, workflow, orchestration, dagster]
keywords: [course assistant, knowledge base chunks, vector index, evaluation dataset, asset partitioning]
draft: false
---

A course assistant system is usually understood as a retrieval-augmented generation (RAG) application, yet its back end maintains a set of datasets that must be kept current: source course documents, document chunks, a vector index, evaluation datasets, model and prompt versions, and aggregated question-answer logs. Compared with the request path, these objects change over longer cycles and have explicit dependencies, and their quality and freshness determine answer accuracy. When an orchestrator is applied to such a system, the primary question shifts from how tasks are ordered and how a process resumes to whether an asset is current, whether its dependencies are clear, and who is accountable.

Dagster's position in this setting follows from the asset model. It manages the production, validation, and tracing of the data rather than long-lived approvals or a large fleet of scheduled batch jobs. Whether the model is warranted depends on conditions that can be checked: knowledge base content changes continuously and the origin of a chunk and an index entry must be known down to the course and document version; evaluation datasets and model or prompt versions need freshness tracking rather than living in the logs of a particular script run; content, algorithm, and operations teams share responsibility for the same data, so ownership and structure must be explicit; and changes in content must be traceable to changes in evaluation results without relying on memory.

When all four conditions hold, the return on asset modelling is clearest. With one or two, the approach can still be used but the modelling effort must be weighed. With none, scripts and scheduled jobs are more economical. A small set of courses, infrequent updates, and evaluation performed by one person are unlikely to repay the cost of an asset catalog and column-level lineage.

## An asset chain from documents to a report

The chain can follow the order of data generation: \`course_content_raw\` for source course documents, \`course_chunks\` for chunks, \`course_embeddings\` for the vector index, \`qa_eval_dataset\` for the evaluation dataset, and \`qa_eval_report\` for the report. Each node is a product maintained over time; downstream depends on upstream, and recomputation scope is derived from dependencies rather than from an operator's memory of execution order.

Ops carry the computation: fetching, cleaning, chunking, calling an embedding model, running retrieval evaluation, and generating the report. Resources express external dependencies: the vector database, the LLM API, and object storage, with implementations switched between local, test, and production. The direct benefit of this separation is that replacing the vector database changes only the resource; asset definitions stay unchanged.

The diagnostic value appears when answer quality declines. Starting from \`qa_eval_report\` and walking backwards can distinguish three causes: the evaluation dataset does not cover this class of question; retrieved chunks come from an older document version; or the embedding model changed while the index was not rebuilt. Without the chain these hypotheses rely on experience, and vector retrieval is a poor place for guessing because its input is high-dimensional numbers that cannot be inspected by eye.

## Partitions, triggers, and gates

A sensor owns the starting point. New course content triggers rematerialisation of \`course_content_raw\`, and asset dependencies drive the remaining nodes without a manual trigger or an operator on call.

Partitions determine the scope of recomputation. Partitioning \`course_chunks\` and \`course_embeddings\` by course and update cycle rebuilds only changed course content and avoids rebuilding the whole index. Partitioning is also a precondition for backfills: if a week's fetch was missed, a backfill targets that partition without interrupting the pipeline. In a data platform, partitioning is a guarantee of recomputability rather than merely a cost optimisation.

Asset checks form the gate: chunk completeness, embedding dimension validation, and evaluation dataset coverage. Setting \`blocking=True\` on key assets stops an asset with quality problems from propagating downstream. Gate granularity should match the asset partition grain: too coarse and local defects pass; too fine and failures become frequent. Frequent failures lead teams to disable blocking entirely, and a gate that has been disabled is harder to restore than one never built.

## Boundaries against task orchestrators

The case does not prefer Temporal, Airflow, or Prefect first because the object of the problem differs. What must be answered is whether the knowledge base and evaluation set are current and what they depend on; long-lived approvals and multi-day waits are Temporal's territory. What must be expressed is dependency and lineage between assets, with task-graph order as a derived product; Airflow treats the task dependency graph as its first object. What is needed is cross-tool, cross-team asset governance and a data catalog; Prefect is oriented toward moving existing scripts to production with minimal change.

Boundaries are not fixed. If a human approval spanning days appears, that segment can be evaluated for Temporal on its own. If the dominant demand becomes a large, stable, scheduled batch workload and lineage stops being urgent, Airflow's maturity and operational tooling are more advantageous. Framework selection should follow the changing object of the problem rather than be fixed once.

## Modelling risk and implementation cost

The cost of asset modelling starts with definition: what counts as an asset, how dependencies are expressed, which fields are run-time metadata, and who owns the decision. Next is the granularity of checks; both extremes weaken the gate, and a gate that teams agree to disable after false alarms is difficult to restore. Third is partition growth: course count multiplied by update cycles increases the number of materialisations and backfills, forcing a trade-off between catalog coverage and compute cost.

Whether model and prompt versions should be modelled as assets needs separate judgement. They produce no new data rows, but they affect the comparability of evaluation results. Recording versions as assets and linking them to evaluation results is easier to trace than writing versions into script logs. The basis for that choice is whether evaluation results need cross-version comparison, not whether the asset definition looks complete.

Before implementation, four items can be listed: the assets that need lineage and freshness tracking, the assets that need partitioning, the steps that need blocking gates, and the owner of each asset. Once the four are clear, it can be judged whether the primary complexity lies in asset governance. If it lies in task scheduling or process state recovery, evaluate the corresponding framework first before introducing asset management.

## Key points

- The back end of a course assistant is a set of governed data assets, including chunks, the vector index, evaluation datasets, and model versions.
- The value of the chain is the ability to trace a quality failure back through dependencies and distinguish coverage, document version, and index rebuild causes.
- Partitions support incremental recomputation and backfills; gates stop assets with quality problems from propagating downstream.
- Loss of gate granularity and partition growth are the two main operational costs.
- Whether to adopt Dagster depends on whether the primary complexity is asset governance rather than task scheduling or process state recovery.
`;export{e as default};