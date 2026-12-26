var e=`---
title: Dataflow design principles for real-time retrieval-augmented generation
date: 2026-09-03
category: ai-basics
summary: A real-time retrieval system treats streams, incremental updates and update semantics as first-class design concerns when the knowledge source keeps changing.
tags: [framework, rag, retrieval, pathway, realtime, streaming]
keywords: [real-time RAG, stream processing, incremental computation, update semantics, data freshness]
draft: false
---

On Friday evening an operations editor changes three clauses in the support FAQ. On Monday morning the assistant still quotes the old wording. The model's reasoning is not the problem, and neither is the prompt. The index has not kept up: the revised document is already in object storage while the vector store still holds last week's copy, and answers converge only after a full rebuild completes.

The deeper issue is not rebuild speed. The workflow treats a change in knowledge as an exceptional event. Pathway does not describe itself as a RAG framework; it calls itself a Live Data Framework, a Python ETL framework for stream processing, real-time analytics, LLM pipelines and RAG. That framing fixes the order in which design questions are asked and determines where indexing, querying and consistency sit in the system.

## Real-time behaviour as a freshness lag

Most RAG tutorials begin with chunking, embedding and writing to a vector store. The assumption underneath is that the knowledge base already exists and only retrieval quality remains. In production, documents are rewritten, retired and reclassified continuously, and the people making those changes rarely notify the indexing system. The conventional workflow assigns that work to operations: run a batch job on a schedule, and until it finishes users see the previous state.

Whether a retrieval system is real-time therefore cannot be reduced to query latency. The relevant measure is the delay between a source change and the corresponding change in answers, together with the number of manual steps on that path. Define the freshness lag as:

$$
L_{\\mathrm{answer}} = t_{\\mathrm{visible}} - t_{\\mathrm{source}}
$$

Here $t_{\\mathrm{source}}$ is the moment a source record changes and $t_{\\mathrm{visible}}$ is the moment the new content becomes visible to a new query. Query latency measures the response time of a single request; freshness lag measures the distance between system state and external fact. The two metrics answer different questions and cannot substitute for each other.

## One semantics for batch and streaming

The Pathway README lists four properties: the same code for batch and streaming, a scalable Rust engine, incremental computation, and an in-memory pipeline with deployment support. These properties address how data changes enter the system, how updates propagate to downstream results, how retrieval changes as new data arrives, and whether queries remain valid against data in motion.

Sharing one semantics across batch and streaming is what makes real-time behaviour testable. When offline and online paths live in separate codebases, every chunking rule, filter and scoring function has to be rewritten for production, and the two versions diverge with each iteration. After a while, the logic validated in testing no longer matches the logic running in production. Under one semantics, the same routine applied to historical data is a replay, the same routine attached to a live stream is incremental processing, and the output definition stays fixed. The production path can then be rerun over history, which gives real-time behaviour a test surface.

## Freshness and deletion in static indexes

The static picture has three stages: documents are processed offline, an index is built, and queries hit the finished index. That picture works when the corpus consists of papers, manuals or an internal wiki, because those change rarely within a week.

When the sources become log streams, database change streams, continuously synced Drive, SharePoint or Notion folders, or live business documents, the hardest step shifts from building the index once to keeping it close to current. The first build is a one-off project; freshness is a recurring cost. The former can be absorbed through concentrated effort, and the latter cannot be solved the same way.

The static picture also has no place for deletion. When a retired policy document disappears from the source, nothing removes the corresponding vector-store record. If no mechanism handles it, the record persists, remains semantically relevant, and is reliably retrieved into answers. Insertion, modification and deletion need equal treatment, or retrieval results accumulate error over time.

## From query to update as the first question

Pathway's central question can be stated as follows: when the knowledge base keeps changing, how do results update reliably with it. The contrast with "how do I retrieve from a knowledge base" lies in the verb. The first question is about query, the second about update. Once update becomes a first-class concern, several defaults have to be rearranged.

The index stops being a build artifact and becomes an object inside the computation graph that can be updated incrementally. Deletion matters as much as insertion. A single upstream change may invalidate results already produced and trigger recomputation. A restarted service has to recover state rather than build from scratch. Together these requirements define update semantics: which changes must be visible immediately, which can wait, what the maximum delay is, and which consistent state to roll back to after a failure.

The same requirements mark the boundary of the framework. It fits systems where change is the normal condition, not systems whose main task is to retrieve better from a curated corpus. In the latter case, chunking, embedding and reranking models determine quality, and stream processing offers limited help.

## Fit and update semantics

Real-time designs fit questions whose answers must follow operational data, document hubs where an edit should take effect quickly, event-driven retrieval triggered by an order state change, and systems where a stale answer produces a direct complaint.

In the opposite case, a batch of documents updated weekly with a simple query interface gains little from stream processing and takes on learning cost and operational surface. Fit is a matter of complexity matching, not of general superiority.

A practical test is whether the delay between a data change and an answer change is a question the system has to answer. If it is never asked, a static index is adequate. If it is asked daily, the system should be designed as a live one rather than patched with scheduled jobs.

The difference between a patch and a design is whether update semantics can be stated. Without an account of which updates must be immediate, which may wait and which state to restore on failure, real-time remains a descriptive word rather than a verifiable property.
`;export{e as default};