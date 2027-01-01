var e=`---
title: Retrieval framework selection through complexity diagnosis
date: 2026-09-09
category: ai-basics
summary: Turning framework selection into a diagnosis of five complexity types, eliminating mismatched options by exclusion, and separating generation and vector store decisions from the framework choice.
tags: [framework, rag, retrieval, methodology]
keywords: [framework selection, retrieval system, complexity matching, object complexity, retrieval pipeline]
draft: false
---

A team discussion about which retrieval framework to adopt usually produces several incompatible answers. The recommendations point to LlamaIndex, Haystack or RAGFlow, and further questioning tends to degenerate into a comparison of feature lists. Mainstream retrieval frameworks all provide components for document ingestion, chunking, embedding, retrieval, reranking, generation, citation and some form of evaluation. Once their feature tables flatten out, the remaining comparison axes are popularity and documentation quality, neither of which explains which layer will obstruct the system six months later.

The question that matters is therefore not whether RAG can be implemented, but which layer holds the primary complexity. This section presents a diagnostic method: identify the primary contradiction, then eliminate mismatched options according to their design centre.

## Limits of feature tables and diagnostic questions

The questions that actually determine the outcome rarely appear on a feature table: which layer the system fails in first; which language the team needs to organize complexity; and which layer, handled incorrectly, becomes the bottleneck earliest. Those three answers determine which repository to open, not the number of supported features.

The process is closer to diagnosis than to procurement. Departments are organized by the site and mechanism of the problem, not by a list of shared equipment. Retrieval system selection requires the same localization. Confused object structure, a retrieval chain that cannot be evaluated, missing platform capabilities, relations that cannot participate in recall and updates that fail to propagate correspond to different architectural centres. With the wrong diagnosis, a system can support every listed feature and still accumulate long-term patches at the critical layer.

## Five kinds of complexity

The complexity of a retrieval system tends to fall into five categories, each with characteristic questions.

| Complexity | Typical question |
|---|---|
| Object | How are documents, nodes, indexes, metadata and query objects organized? |
| Pipeline | How are retrieval, reranking, filtering, routing and generation connected? |
| Platform | How do knowledge compilation, citation, permissions, team collaboration and data operations fit into one surface? |
| Graph retrieval | How do entities, relations and chunks jointly participate in recall? |
| Live stream | When data keeps changing, how do the index and answers stay synchronized? |

These categories correspond to the design centres of the five frameworks. LlamaIndex speaks in Document, Node, Index and QueryEngine, starting from how knowledge becomes a queryable object. Haystack uses Component, Pipeline and Router, starting from how a retrieval chain is explicitly orchestrated and evaluated. RAGFlow foregrounds Context Engine, Dataset, Testing and Sharing, starting from how to obtain a complete platform directly. LightRAG describes systems through Entity, Relation, Chunk and Query Mode, starting from lightweight graph-enhanced recall. Pathway centres on Stream, Incremental Update and Freshness, starting from keeping answers current while data changes.

Selection then becomes concrete: determine which complexity type holds the primary contradiction, choose the framework whose design centre addresses it, and let elimination handle the rest.

## Common misjudgements

The first misjudgement treats RAG frameworks as roughly equivalent. Their core abstractions differ substantially: one leads with objects, one with retrieval chains, one with platforms, one with graph structures and one with data streams. Treating them as interchangeable reduces the selection criterion to popularity. A framework centred on document objects can technically support a knowledge system that requires multi-role collaboration and permission governance, but the platform capabilities must be supplied continuously outside the framework, and that cost accumulates over time.

The second misjudgement assumes that the framework with the most features is best. Feature coverage and complexity matching are separate properties. A framework with broad coverage and a misaligned design centre produces persistent friction whose cost is spread across daily development and maintenance. A framework with a shorter feature list and the right abstractions often lets the team write half the adapter code in the layer that matters. The cost of choosing a framework includes not only initial integration but also later modification, testing and the effort of understanding it during handover.

## Separating adjacent decisions

A subtler error bundles adjacent but independent decisions into one question.

Choosing a generation model and choosing a retrieval framework are separate decisions. Which large language model writes the answer and which framework organizes context can be evaluated independently. Blending them blurs the criteria: a weak retrieval layer is not hidden by a stronger generator and may be amplified, because a more capable model can organize incorrect context into fluent answers. Likewise, vector stores — Qdrant, Weaviate, Milvus, Pinecone, Elasticsearch — are retrieval infrastructure, while a retrieval framework is a language for organizing complexity on top of that infrastructure. The two can be decided separately: changing the framework need not change the vector store, and changing the vector store need not require adjusting the framework.

## Structure of the selection card

The diagnosis should end in a short record card with three items: the primary contradiction belongs to objects, pipeline, platform, graph relations or live updates, with multiple categories permitted; which adjacent but independent decisions, such as the generation model and the vector store, are excluded from this selection; and one closing sentence identifying the layer where the system is likely to fail first.

The card is not primarily an artefact for a review meeting. Three months later, the team needs to recall why a route was rejected and whether the reason was a mismatch or an incomplete understanding. If the card cannot state the layer where failure occurs first, the diagnosis is unfinished, and any framework name at that point is a guess. The card should be stored where every member can reach it rather than in a private notebook, so later reviews and handovers rest on the same documented reasoning instead of a reconstruction of memory.
`;export{e as default};