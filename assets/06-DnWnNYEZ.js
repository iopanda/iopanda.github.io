var e=`---
title: Framework selection by complexity layer: RAGFlow, LlamaIndex, Haystack, LightRAG and Pathway
date: 2026-09-03
category: ai-basics
summary: Five retrieval frameworks address different complexity layers; object, pipeline, platform, graph and streaming concerns determine which one fits a team's current problem.
tags: [framework, rag, retrieval, ragflow, architecture]
keywords: [framework comparison, knowledge platform, graph retrieval, streaming updates, complexity layers]
draft: false
---

Framework selection meetings commonly involve advocates for several frameworks, each citing a different strength: flexibility, explicit pipelines, graph retrieval quality or real-time updates. The disagreement usually stems from different assumptions about the complexity layer under discussion. Placing the five frameworks in one frame turns the question from which is better into which layer holds the current complexity. RAGFlow's position becomes clear: it starts neither from document, node and index objects nor from components and pipelines, but from a context engine.

## Five kinds of complexity

Object complexity covers how documents, nodes, indexes and query objects are modelled and how retrieval results move between them. Pipeline complexity covers component connection, branching and failure retry. Platform complexity covers multiple users, permissions, sharing, testing and operations. Graph retrieval complexity covers the extraction of entities and relations and the way a graph participates in recall. Streaming complexity covers the consistency of index and queries while data changes continuously.

A team's principal bottleneck usually sits in one layer. The typical symptom of a wrong selection is a platform problem that receives a toolkit for building a platform.

These kinds are not mutually exclusive, and most systems encounter several in sequence. Their difficulty lies in similar symptoms. Poor answer quality may result from an object model that fails to express chapter relations, a pipeline missing a reranking node, or a parsing stage that is already wrong. The first two require code changes; the last requires a different parser and template. Without that distinction, any selection process degenerates into trial and error.

## Object and pipeline layers

LlamaIndex uses document objects and query objects as its main abstractions, offering mechanisms to describe document-tree structure and query paths; the shape of the system is written by the team using it.

Haystack uses components and pipelines as its main abstractions and is closer to an explicit retrieval pipeline language: the responsibility of each node and the movement of data between nodes are expressed in code.

| Framework | Main abstraction | Difference from RAGFlow |
|---|---|---|
| LlamaIndex | document and query objects | an integrated context engine rather than an object toolkit |
| Haystack | components and pipelines | an end-to-end platform flow rather than a pipeline language |

Both provide materials for constructing a system; RAGFlow provides a prebuilt system. Freedom and delivery speed form an exchange relationship, and the choice depends on whether the team needs control over every stage.

## Specialised routes: graph and streaming

LightRAG focuses on graph-enhanced retrieval, organising knowledge as entities and relations and letting retrieval follow graph structure. The route is advantageous for multi-hop reasoning and for cases requiring dispersed facts to be connected, but it does not address parsing quality, citation display or platform operations.

Pathway is closer to a foundation for real-time data flow and incremental updates. Its premise is that data changes continuously and the index follows the data instead of being rebuilt daily. That perspective fits logs, market data and continuously ingested document streams, and its concern is the correctness of the stream.

The comparison involves no ranking of strength: one route develops graph depth, another develops streaming direction, and RAGFlow develops platform breadth.

## Locating by principal bottleneck

| Principal bottleneck | More natural choice |
|---|---|
| object modelling and query orchestration | LlamaIndex |
| explicit pipelines and component wiring | Haystack |
| entity relations and multi-hop retrieval | LightRAG |
| continuously changing data and incremental updates | Pathway |
| parsing, citations, testing, permissions and sharing | RAGFlow |

The table cannot replace judgement, but it prevents a common error: using a platform to solve an object-layer problem, or using an object toolkit to carry platform requirements. The first feels constrained everywhere; the second leads to a self-built permission system by the third month.

When both capabilities are genuinely required, layering is the cheaper approach: use a lightweight framework to complete the retrieval prototype and object structure, then migrate the knowledge layer to a platform once permission, sharing and evaluation requirements actually appear. The reverse order costs more, introducing a full platform first and then removing unsuitable defaults one by one.

## Boundary of the platform layer

The cases where RAGFlow fits poorly are specific. When a lightweight retrieval prototype must be validated in code, its startup cost is high. When tight control over the object layer or pipeline layer is required, its defaults become obstacles. When the principal bottleneck is graph retrieval or streaming updates, its focus lies elsewhere. When platform-layer requirements have not been confirmed, advance investment is unwarranted.

A more practical test is whether the system has entered the knowledge-platform stage. The criterion is not document count but signals: multiple maintainers, tiered permissions, traceable answers, and changes covered by regression tests. When those signals exist, the default design of RAGFlow matches them; when they do not, its weight may exceed current requirements.

The goal of selection is a framework on the same layer as current complexity, not the framework with the most features. Complexity grows and frameworks can be replaced, so resolving the current layer is more economical than buying capabilities for the next one in advance.

## Key points

- Differences between retrieval frameworks fall into five complexity layers: object, pipeline, platform, graph retrieval and streaming.
- LlamaIndex and Haystack centre on object models and pipeline abstractions, providing materials for constructing a system.
- LightRAG and Pathway specialise in multi-hop graph retrieval and incremental stream processing respectively.
- The default design of RAGFlow addresses the platform layer and fits scenarios with multiple maintainers, tiered permissions, traceable answers and regression testing requirements.
`;export{e as default};