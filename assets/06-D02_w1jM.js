var e=`---
title: Retrieval framework selection: Haystack's position and boundaries
date: 2026-09-03
category: ai-basics
summary: Haystack differs from LlamaIndex, RAGFlow, LightRAG and Pathway by treating the retrieval chain as its primary abstraction; the choice depends on which complexity dominates a system.
tags: [framework, rag, retrieval, haystack, architecture]
keywords: [Haystack, LlamaIndex, RAGFlow, LightRAG, Pathway, context engineering]
draft: false
---

Architecture reviews tend to raise the LlamaIndex question after the whiteboard already holds several retrieval chains, a few rerankers and an approval node. The answer decides where the discussion goes. Compared as feature lists, selection becomes a contest of breadth; framed around the system's dominant complexity, the discussion targets the actual bottleneck among flow, object model, platform, graph retrieval and real-time streaming.

## Explicit chain model versus object model

Haystack's core abstractions are the component, the pipeline and the route. It focuses on how the retrieval chain executes, how components divide work, how routing is expressed explicitly, how evaluation attaches to the main path, and how operation remains transparent. LlamaIndex's core abstractions are the document, node, index and query engine; it focuses on how data becomes queryable objects and how those objects extend into different engines.

The two frameworks address different primary problems. One emphasizes transparency and governance of a flow; the other emphasizes organization of knowledge objects and extension of query capabilities. The difference becomes most visible as requirements spread. Organizing by object tends to add indexes and node types; organizing by chain tends to add components and boundaries. The first approach thickens the system layer by layer, while the second demands a continuously clear chain diagram.

## Default centres compared

Placed beside the three frameworks it is often compared with, Haystack's position becomes clearer:

| Against | Primary abstraction | Haystack's first question | When the other is the better fit |
|---|---|---|---|
| LlamaIndex | documents, nodes, indexes, query engines | explicit composition of the retrieval chain | the main difficulty is organizing data into queryable objects |
| RAGFlow | an integrated parsing, indexing, retrieval and context layer | keep each layer separate and let the user compose the chain | a working end-to-end platform is needed quickly |
| LightRAG | lightweight graph-enhanced retrieval | explicit composition of a general retrieval chain | graph relations decide recall quality |
| Pathway | continuously changing data flows and incremental indexes | organization and governance of the retrieval chain | the main problem is data freshness and streaming updates |

The four rows correspond to four default centres: objects, platform, graph relations and data flow. Haystack's default centre is the chain. To locate a system's best fit, assess five dimensions — flow complexity, object complexity, platform complexity, graph retrieval complexity and real-time streaming complexity. The highest score points to the framework best suited to that kind of difficulty.

## When it is the right backbone

Several conditions make Haystack an appropriate backbone: an explicit pipeline is needed before convenient wrappers; hybrid retrieval is required rather than a single vector lane; routing, ranking, filtering and evaluation must be first-class parts of the chain instead of helper functions scattered through scripts; observability and recoverability must live inside the retrieval flow; and the target is production retrieval-augmented generation rather than a first demo.

These signals share one conclusion: the chain itself needs to be designed and governed. The earlier such signals appear, the more valuable it is to draw the diagram precisely. If a clear flow diagram already exists, the framework decision is largely settled; what remains is deciding which components to implement in-house and which to take off the shelf.

## When it is not, and common misreadings

Haystack is not the first choice when the emphasis is on designing document and index objects, when an end-to-end RAG platform is required out of the box, when the main exploration is graph RAG, when real-time streaming updates dominate, or when the system is still small enough that the pipeline abstraction feels heavy. Each of these reasons is valid on its own.

Three misreadings recur. The first treats Haystack as a tool that merely writes steps down neatly, overlooking its explicit chain governance. The second assumes a pipeline abstraction is necessarily more advanced than an object framework, though they address different kinds of complexity. The third assumes that support for hybrid retrieval makes frameworks interchangeable, though hybrid retrieval is only one link in the chain. A subtler misreading equates production readiness with less code; in practice it often means the opposite, since failure fallbacks, handling of insufficient context and conditions for handoff to a person all require explicit implementation.

## Context engineering and the selection decision

The Haystack README positions the framework as built for context engineering. Taken literally, this means retrieval is not only lookup: ranking, filtering, combining, structuring and routing are all stages of processing context. Once that definition is accepted, the design goal moves from retrieving more material to processing context step by step into something that supports the current answer. Such a process is naturally expressed as a pipeline and requires evaluation to sit on the main path rather than in an add-on module.

The selection question is therefore not whether a framework has the most features, but whether the team is willing to make the context-processing path explicit. If it is, Haystack is a sound backbone. If not, any framework will reach a similar limit in time.

## Key points

- Haystack's primary abstraction is the explicit retrieval chain, distinguishing it from knowledge-object and platform-centred frameworks.
- Selection should follow the system's dominant type of complexity rather than the length of a feature list.
- Production readiness requires explicit handling of failure fallback, insufficient context and human handoff.
- Context engineering treats retrieval, ranking, filtering and routing as one context-processing pipeline.
`;export{e as default};