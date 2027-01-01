var e=`---
title: Retrieval framework routes: Pathway against object, pipeline, platform and graph designs
date: 2026-09-03
category: ai-basics
summary: Comparing Pathway with LlamaIndex, Haystack, RAGFlow and LightRAG by the kind of complexity each design treats as primary, and by the cost of each route.
tags: [framework, rag, retrieval, pathway, architecture]
keywords: [framework selection, retrieval pipeline, graph retrieval, live knowledge stream, architectural complexity]
draft: false
---

Placed on one feature table, the five retrieval frameworks invite the conclusion that all of them support RAG and can replace each other. That comparison misses a more important difference: which kind of complexity each framework assumes it must handle first. Once feature lists converge, selection criteria fall back to popularity and documentation quality, neither of which is a technical argument. This section does not score features. It identifies the design centre of each route, the contradiction that route addresses, and the cost implied by choosing it.

Pathway's position among these frameworks is comparatively clear: it begins from live data, incremental computation, stream processing and real-time RAG rather than from document objects, an explicit retrieval pipeline, a platform-level knowledge layer or graph retrieval. The useful comparison therefore asks what each route treats as its primary problem. The table maps the five kinds of complexity.

| Framework | Complexity addressed first | Design centre |
|---|---|---|
| LlamaIndex | object organization | the object form in which knowledge is indexed and queried |
| Haystack | flow orchestration | how a retrieval chain is connected and evaluated |
| RAGFlow | platform delivery | how a knowledge layer ships as a complete product |
| LightRAG | graph retrieval | how entities and relations enter recall |
| Pathway | live streams | how updates propagate and keep results valid |

## Object organization and update propagation

LlamaIndex starts from document objects and query objects. Its strength is shaping heterogeneous material into structures that can be indexed and composed, and then running queries over those structures. When documents include PDFs, tables and web pages with hierarchical relations, this abstraction addresses unification directly. Pathway starts from knowledge streams and update propagation. It cares about the source of each record, how often it changes, and which existing results should be invalidated after a change. Both produce systems that answer questions, but their internal skeletons differ: one is organized around data structures, the other around data movement.

Haystack sits on the process side. It makes the explicit retrieval pipeline its object, with recall, filtering, reranking and generation as replaceable and measurable steps. Pathway puts the live data pipeline first and treats retrieval as a stage near its end. Put briefly, one stabilizes the retrieval chain, the other stabilizes update semantics. When the team's main work is comparing recall strategies and reranking models along a pipeline, Haystack's abstraction is more direct. When the main work is coping with data that keeps changing, even a carefully designed chain needs a reliable update mechanism first.

## Retrieval chain and platform delivery

RAGFlow delivers a complete context engine and knowledge platform. It packages document parsing, knowledge-layer organization, retrieval and generation into a system usable out of the box, at the cost of accepting its overall design. Pathway supplies a streaming and real-time update foundation together with an LLM extension pack containing document parsing, embedding, indexing and reranking components; the full retrieval chain and platform layer still have to be composed. The first is closer to a knowledge platform, the second to a real-time data framework. One reduces integration work, the other preserves design room.

## Graph retrieval and freshness

LightRAG takes a different technical route: graph-enhanced retrieval. It focuses on how entities and relations enter retrieval, which improves support for multi-hop questions and cross-document links. Pathway focuses on freshness, incremental updates and streaming. The two directions barely overlap: one addresses relations that are not being used, the other addresses results that are already stale. If the problem lies in the graph structure, adopting Pathway will not fix it. If the problem lies in timeliness, adding a graph structure will not fix it either.

## The independent live-stream route

Spread the five kinds of complexity apart and live streaming forms a separate route, with four conditions that must hold together: data keeps changing; updated answers must become visible quickly; streaming ETL and retrieval are tightly coupled; and replay, persistence and consistency are primary requirements. When all four hold, live streaming is not an additional feature. It is the system backbone.

The live-stream route also amplifies defects elsewhere in the system. Once the index updates, stale answers become visible. Once results are recomputed, rough chunking and scoring affect accuracy directly. In a static system those problems can be hidden by periodic rebuilds. Under streaming operation they return on every update, so the retrieval layer should already be acceptably correct before this route is chosen.

## Boundaries of applicability

In several other situations Pathway becomes a burden: static document question answering with a focus on object organization; work centred on evaluating and tuning a retrieval pipeline; graph retrieval as the primary contradiction; and inherently low update frequency. In those cases the streaming runtime, state management and replay semantics have no role to play, leaving only a learning curve and operational cost.

A framework's complexity is not limited to code volume. It includes the way of thinking that adopters must acquire. A streaming framework requires the team to reason about windows, watermarks, replay and state consistency, and those concepts reappear in reviews, incident analysis and handovers. If the system does not need them, they are pure overhead.

An operational test is to count, over the past three months, the complaints or rework caused by the data having changed while the results did not. A count of zero means live updates are not yet the primary contradiction. A weekly count means they can no longer be treated as an edge case. The reason written in an architecture document should therefore read that the system is constrained by live-update complexity and the backbone must be live data, not that the framework has more features. The former is testable; the latter is a preference. When the former cannot be written, the project is probably not at the stage that needs it.
`;export{e as default};