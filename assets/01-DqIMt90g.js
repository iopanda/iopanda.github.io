var e=`---
title: Document, node and index as first-class objects in LlamaIndex
date: 2026-09-03
category: ai-basics
summary: How LlamaIndex separates document, node and index responsibilities, and why that layering matters for retrieval systems.
tags: [framework, rag, retrieval, llamaindex, index, node, document]
keywords: [data framework, document object, node abstraction, index structure, metadata governance]
draft: false
---

Most teams begin a RAG system with the same five steps: documents enter, text is chunked, embeddings are computed, the top k results are retrieved, and the selected text is placed in a prompt. That chain runs and is enough for a demo, but it skips a basic question: what does a document become once it is inside the system? LlamaIndex starts from that question. It defines itself as a data framework, and its README lists data connectors, data structuring, an advanced retrieval and query interface, and high-level and low-level APIs that coexist. In the core code, \`Document\`, \`TextNode\` and \`VectorStoreIndex\` are not implementation details but the framework's first language. RAG begins with how data is organised into queryable objects, and prompting is one stage within that structure.

## A data framework rather than a prompt technique

Listing data connection, data structuring and a retrieval-and-query interface side by side treats ingestion, representation and retrieval as three separate stages, with generation after them. That split has direct consequences for system evolution. Adding a data source changes the connection layer, adjusting a chunking strategy changes the structuring layer, and changing a retrieval algorithm changes the index and query interface, without each change intruding on the others. If RAG is understood as prompt assembly, provenance, granularity, metadata and query interfaces collapse into an array of strings, and every later governance requirement forces rework.

## Documents and nodes: source semantics and retrieval semantics

The comment on \`Document\` in \`schema.py\` reads: a generic interface for a data document, and a document that connects to data sources. These two sentences state that Document represents a document object from some data source, not a slab of text. It carries metadata, an id, a text resource and related context. In a real knowledge system, information beyond the content matters as much: provenance, ownership, document identity, metadata available for filtering, audit and citation support, and permission isolation. If the initial model stores only a few strings, that information is not discarded; it returns item by item as the project grows.

\`TextNode\` is a concrete subclass of \`BaseNode\` and serves as the basic unit of retrieval and synthesis. The node layer exists because the retrieval unit and the source document unit rarely coincide in practice. One PDF splits into many nodes; one node may represent a paragraph, a block or a multimodal fragment; nodes must also carry embeddings, positions, metadata and relationships. With the split, the document lifecycle and the chunk lifecycle stop being coupled, retrieval granularity can change with the business requirement, and source semantics are preserved.

The node layer also makes citation implementable. When an answer marks its source, it points to a node rather than a whole document. A reader returning to the original text needs to locate a specific paragraph, which depends on the position information held by the node. The document layer answers where the content came from; the node layer answers what justifies a citation. Once those are separate, citation generation does not have to guess a location inside an entire file.

## The index boundary

The class comment on \`VectorStoreIndex\` reads: an index that is built on top of an existing vector store. It is easy to read this as saying LlamaIndex is merely a vector store wrapper. At this level an index is an abstraction: it decides what structure organises the nodes, how nodes become a queryable representation, and how a query interface returns a retriever or a query engine. A vector index is a common starting point, but reducing the framework to a vector store wrapper misses the centre of the index design.

\`base.py\` exposes several engineering signals. \`embed_model\` can be set explicitly, which makes the embedding model an independent capability rather than an implicit default. \`insert_batch_size\` exists, which treats ingestion scale and throughput as real concerns. \`transformations\` are injectable, which makes pre-index transformation part of the standard flow. \`storage_context\` stands alone, decoupling the storage backend from index logic. \`as_retriever()\` shows that an index can become a retriever interface. Together these interfaces describe an index as a system object, not a call that writes data to a backend. They point to one property: replaceability. The model, batch size, transformation steps, storage backend and retrieval interface can all be swapped without rewriting the chain.

## Two API levels

The README also stresses both API levels. The high-level API ingests and queries data in about five lines of code, while the low-level API lets users define their own connectors, indices, retrievers, query engines and reranking modules. Together they fix the product's position: it neither stops at a demo-level wrapper nor offers only low-level parts. A user can get a flow running and then descend to the object layer. For a team, the value is that newcomers start quickly while architectural changes are not blocked by high-level encapsulation.

Frameworks with only a high-level API require rewriting once requirements go deeper; frameworks with only low-level components transfer assembly cost to the user. Providing both levels costs extra documentation and buys the ability for one set of objects to serve readers at different experience levels.

## Objects versus pipelines

Comparing with Haystack makes the point of entry visible:

| Dimension | LlamaIndex | Haystack |
|---|---|---|
| First language | document / node / index / retriever / query engine | component / pipeline |
| Form | data object framework | retrieval pipeline framework |
| Priority | how data becomes queryable objects | how retrieval and generation are wired |

If the design begins with what documents turn into after they enter the system, LlamaIndex fits. If it begins with how retrieval, reranking and generation are orchestrated, Haystack is more natural.

A developer can tell from the code whether a section handles documents, nodes or indexes, and can replace the embedding model, vector store or retriever without rewriting the chain. An architect can draw responsibility boundaries between ingestion, indexing and retrieval, and treat multi-source access, metadata governance, chunk granularity and index persistence as separate design questions.
`;export{e as default};