var e=`---
title: Incremental indexing and update semantics in streaming retrieval
date: 2026-09-03
category: ai-basics
summary: Live retrieval is tested first by deletion, late data, and replay; placing the index inside an incremental computation graph turns update semantics into explicit, testable constraints.
tags: [framework, rag, retrieval, pathway, streaming, incremental, index]
keywords: [streaming ETL, incremental index, update semantics, differential dataflow, consistency]
draft: false
---

In a deployed retrieval system, the neglected path is deletion and correction. A team retires a policy document and removes the vector store entry at once, but cached answers, conversation history, and in-flight batches may still reference it. A user asks about a withdrawn clause and receives a well-cited answer built on a fact that no longer holds. On a static corpus this remains rare, because a corpus change is an event a person triggers. Once sources change continuously, deletion, correction, and redelivery become routine, and the retrieval stack must define what they mean.

Pathway places this problem back in stream processing. Its README states that the same code serves local development, CI/CD tests, batch jobs, stream replays, and data-stream processing, with a Rust engine built on Differential Dataflow performing incremental computation. The external-index integration documentation adds a constraint: index integration currently operates in as-of-now mode, meaning that later modifications to the index do not trigger recomputation of answers to earlier queries, and the query stream must therefore be append-only.

## A shared execution model over signed changes

One codebase covering those environments means they share the same operator semantics, with differences concentrated in deployment configuration rather than code branches. Retrieval pipelines carry many parameters: chunk size, filter thresholds, scoring weights, and timeouts. If offline and online pipelines are maintained separately, offline tuning does not transfer, and when recall falls in production it is hard to tell whether data changed or the logic diverged. A shared semantic makes replay a diagnostic: the historical interval is replayed as it arrived and outputs are compared for reproducibility.

The input to incremental computation consists of signed changes. An inserted record is a positive difference, a deleted record is a negative difference, and operators update their state from those differences. Database materialised views follow the same idea, except that the materialised object here is the retrieval index and the answers derived from it. So upstream systems must retain deletion and update information rather than emitting append-only events, which would push deletion semantics downstream where inference is often unreliable.

## The external-index contract

The external-index integration documentation lists four requirements: the index operates in as-of-now mode; the query stream should be append-only; the index implements add, remove, and search; and the index factory creates a separate instance for each worker.

The meaning of as-of-now requires precision. A query is answered against the index state at the moment it is received, and later modifications to the index do not trigger recomputation of answers to earlier queries. The mode describes the time relationship between an answer and an index state; it does not grant access to arbitrary historical snapshots, and it does not promise an interpretable intermediate result while the stream is still settling. Because earlier answers are not recomputed, the query stream must be append-only; otherwise edits to query rows cannot be aligned with the recomputation mechanism.

Of the three methods, search is the only one classical RAG uses; add and remove are introduced by continuously changing corpora. The role of remove is to take a deleted record out of the index so that later queries no longer match it; whether existing answers become invalid is a separate question. Under as-of-now mode the framework does not recompute earlier answers, so that question belongs to the application layer and is addressed through version markers, cache invalidation, or rerunning queries. The factory creates one index instance per worker, distributing index memory and state across processes and allowing horizontal scaling.

## Update semantics as an architectural constraint

In static retrieval, an update usually means rebuilding the index, a periodic operational task. Under continuous change, an update is a combination of semantics: insertion and deletion of records, recomputation of dependent results, replay of historical intervals, and consistency under late or out-of-order data. These semantics determine three observable quantities: the delay from data creation to retrievability, the delay until a deletion or correction takes effect in query results, and how much state survives a restart.

None of these improves by tuning top-k or swapping the embedding model. They depend on whether the index supports incremental updates, whether caches and the answer layer participate in invalidation, and whether the query stream is append-only. Teams often discover after an incident that a retired document is still cited or a superseded notice still ranks first. The root cause is rarely the ranking function; it is the absence of any designed path for "this earlier result must become invalid". Building that path requires three layers: the index stops future matches for deleted records; the answer layer identifies and invalidates results that depended on the old record; and a recomputation layer reruns affected queries by version when a correction arrives.

## Integration choices and selection limits

The append-only requirement defines the scope of "real time". As-of-now mode is itself a stated limit: the index can keep changing while answers to earlier queries are not recomputed. Attaching a rewritable query stream to such an index produces no error, yet an edited query cannot be matched correctly to its old answer, and the failure surfaces only later.

The first selection question is therefore how an index handles deletion and correction: after a call to remove, do caches, historical answers, and downstream derived results become invalid together; is the query stream guaranteed append-only; and how do per-worker index instances converge? Support for many vector stores and strong recall numbers matter, but they do not answer these questions.

## Key points

- Continuous change makes deletion, correction, and out-of-order arrival the core of update semantics, with an impact comparable to recall quality.
- Pathway places batch, stream replay, and online processing on one execution model, with incremental computation over signed differences.
- Under as-of-now mode an external index does not recompute earlier answers, so the query stream must be append-only; add, remove, search, and a per-worker instance form the contract.
- Deletion becomes visible only through index removal, answer invalidation, and recomputation; a gap in any layer leaves stale output.
`;export{e as default};