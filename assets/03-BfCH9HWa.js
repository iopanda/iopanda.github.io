var e=`---
title: Query modes and retrieval strategies in LightRAG
date: 2026-09-03
category: ai-basics
summary: LightRAG exposes naive, local, global, hybrid, and mix query modes, separating local entity retrieval from global relational retrieval and framing hybrid strategies as a per-query trade-off between evidence fidelity and relational context.
tags: [framework, rag, retrieval, lightrag, hybrid, graph-rag]
keywords: [query mode, hybrid retrieval, local search, global search, graph-aware retrieval, vector retrieval]
draft: false
---

Changing the query mode from local to mix on the same knowledge base and the same question can produce a visible difference in answer quality. The observation indicates that recall is not a decision settled once by choosing an architecture; it is a policy reconsidered for each question.

LightRAG exposes five query modes in its query interface: naive, local, global, hybrid, and mix. The README sets mix as the default query mode and reports that a reranker significantly improves mixed queries. A framework that makes five modes visible treats the mode as part of the interface rather than as an internal detail.

## Naive as the chunk-vector baseline

Naive mode corresponds to conventional chunk-based vector RAG: split the text, embed the chunks, and take the top-k by similarity. Within LightRAG it occupies a distinct position: it is the baseline that the graph-enhanced path aims to improve on, and it is also the source-text path that has to remain.

The justification is practical. Some questions require a single passage: the exact wording of a sentence, the name of a parameter, or the characters in an error message. Answering those through a graph is a detour. The answer already sits in one chunk, and direct retrieval is the fastest route.

Naive is therefore not a reduced configuration but one end of the retrieval spectrum. Without it, mix would have no vector path to combine with the graph paths.

## Starting points of local and global search

Local retrieval favors specific entities and local context. It starts at an entity and retrieves the relations and source chunks around it. Questions about how a function is used or which section states a rule follow this route; their boundaries are clear and their landing point is concrete.

Global retrieval favors macro themes and relation chains. It does not start from one entity but descends from the overall relational structure. It suits questions about the knowledge structure of an entire course or the core disagreement between two approaches. Its answer is not a single passage but an organized set of relations.

The distinction concerns the starting point rather than the size of the search space. Local expands outward from a node; global descends from structure. Confusing the two shifts the recall. Local retrieval applied to a broad question produces many correct but fragmentary passages. Global retrieval applied to a specific question produces a plausible summary that cannot be matched to the source.

## Query modes as per-query policy

Public discussion of vector RAG versus graph RAG is often framed as an architecture choice. The five modes reframe the issue as query-time policy: one set of indexes can serve different kinds of question, and switching costs one parameter.

Hybrid merges the candidates from local and global retrieval, while mix also includes naive vector retrieval. The question distribution of a real system is rarely uniform. Most questions need relations to locate material and source text to deliver evidence, and using a single path leaves a substantial share of questions with constrained answers.

A secondary benefit is cross-checking between paths. If a chunk retrieved by vector similarity has no relation edges in the graph, that inconsistency may indicate an isolated passage or a missing extraction result. A single-path system cannot observe the inconsistency.

## Failure modes of vector-only and graph-only retrieval

Vector-only retrieval is weak on structure. It can find the chunk that discusses a thing but struggles to locate the connection between that thing and another, so answers read as a set of individually true quotations.

Graph-only retrieval is weak on source detail and local evidence. It may know that two entities are related, but the relation description can be a one-line summary that omits specific conditions, exceptions, and original wording. The structure looks clean until a second or third follow-up question exposes the missing support.

Coverage in an extraction-based graph is constrained by the extraction result. An entity omitted during extraction does not exist in the graph structure, so questions about it will not reach the corresponding relations. A vector index treats every chunk equally and retains a chunk as a candidate even when no entity was extracted from it. A graph-only system's blind spot can therefore take the form of an object that is absent from the relation structure, not merely a relation that cannot be found. Hybrid and mix preserve both source evidence and relational meaning, acknowledging that each recall path covers only part of the question.

## Mode selection and evaluation cost

A rough decision rule is sufficient in practice. Questions about a specific object, term, or passage use local. Questions about the whole, comparisons, impact, or a narrative use global. Questions that combine specific objects with relational follow-ups use hybrid. When the type is unclear, use mix.

The rule need not be precise because choosing the wrong mode degrades answer quality rather than breaking the system. The more serious problem is keeping only one path, which forces every question through the same route and abandons correct answers for part of the workload by design.

Additional modes also raise evaluation cost. Multiple modes combined with prompt variants, top-k values, and reranker settings produce a matrix that grows quickly. A common practice is to fix two configurations first, a conservative default and one specialized configuration for the dominant question type, and enable the rest only after evidence justifies them.

## Key points

- Naive preserves conventional chunk-vector retrieval and supplies the source-text path for mix.
- Local starts from entities and retrieves local context; global starts from relational structure and retrieves macro themes.
- Hybrid and mix combine the graph and vector paths as policies for different question types, not as competing architectures.
- Vector-only retrieval lacks cross-passage connections; graph-only retrieval is constrained by extraction coverage and source detail.
- Mode choice is a per-query decision, while the number of modes and parameters expands the evaluation matrix.
`;export{e as default};