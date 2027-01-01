var e=`---
title: Component layering and fault isolation in a Haystack retrieval pipeline
date: 2026-09-03
category: ai-basics
summary: Examines the responsibility boundaries of document store, retriever, ranker and generator in Haystack, and how layering enables evaluation and fault isolation.
tags: [framework, rag, retrieval, haystack, document-store, retriever, ranker, generator]
keywords: [Haystack, document store, retriever, reranking, layered evaluation]
draft: false
---

Retrieval-augmented generation (RAG) systems often encounter a common obstacle during troubleshooting: users report a decline in answer quality but cannot indicate whether the defect lies in recall, ranking, or generation. When the chain has only one exit, every kind of failure surfaces in the same place, looks alike, and is difficult to separate. Haystack exposes the processing stages as distinct components in order to give those failures locatable boundaries.

A pipeline language without a component family behind it is only a descriptive diagram. Haystack supports its abstraction with components that have clear responsibilities: document store, retriever, ranker, and generator, together with the builders, routers, and writers that assemble, route, and write results. \`InMemoryDocumentStore\`, \`InMemoryBM25Retriever\`, \`InMemoryEmbeddingRetriever\`, and \`LLMRanker\` share a consistent set of conventions: a single purpose, explicit inputs and outputs, serializability, and the ability to drop directly into a pipeline.

## Retrieval semantics owned by the document store

\`InMemoryDocumentStore\` implements six responsibilities: BM25 tokenization, an embedding similarity calculation, shared or local storage, an async executor, filtering, and score scaling. Only one of the six is a conventional database duty. The class therefore reaches beyond a storage interface and owns part of the retrieval semantics: how documents are tokenized, how BM25 scores them, how embeddings are compared, and how filters take effect. "Retrieval backend object" is a more accurate description than "database connector". Replacing a document store also replaces a set of retrieval behaviours: the tokenization method, the similarity function, handling of empty embeddings, and whether existing filter expressions still work. In engineering terms, that is more demanding than selecting the storage library itself.

Sparse and dense retrieval becoming separate components follows naturally from this design. \`InMemoryBM25Retriever\` accepts query, filters, and top_k, returns documents, and supports REPLACE and MERGE as filter policies. \`InMemoryEmbeddingRetriever\` is built in almost the same shape, with query_embedding as its input. Independent components provide three benefits: sparse and dense retrieval can be tuned separately instead of sharing one top_k; hybrid retrieval is expressed as a composition of two components rather than a hidden switch inside one retriever; and the pipeline diagram shows which recall path ran at a given step. Because top_k belongs to the retriever rather than the whole chain, each chain can set it according to its cost and hit rate—three results for an FAQ chain, twenty for a concept-answering chain—without adopting a global compromise. BM25 is a first-class capability in this architecture: terminology, identifiers, proper nouns, and chapter names are query types that embeddings tend to miss and BM25 matches precisely.

## Responsibilities of ranking and generation

\`LLMRanker\` embodies several requirements: a built-in prompt template, a request for a structured JSON ranking, an explicit top_k, and a defined fallback path on failure. These details show that reranking is a formal component in Haystack, with failure handling as part of its interface. In practice, reranking is often treated as an auxiliary tuning step, yet it frequently determines usability: recall has found relevant documents, while the ranking places three similar but incorrect chapters first.

The generator occupies a late stage of the pipeline rather than the centre of the system. Retrieval, ranking, routing, and filtering upstream matter just as much. The prompt builder before generation organizes retrieved results, instructions, and context into readable input; decisions do not occur at that layer. Which documents are recalled, how they are ordered, and whether the chain switches paths are all settled upstream. The generator receives an already processed context, so "the model produced a deviation" and "the context supply was wrong" can be evaluated separately instead of being folded into a vague explanation.

## Filtering as a legality constraint

Both retrievers accept filters and a filter_policy. Real retrieval concerns more than similarity: whether a document is permitted, whether it belongs to the current tenant, whether it should enter the candidate set only in a specific scenario, and how runtime filters merge with defaults. Governance and retrieval are therefore bound at the component layer instead of being added as a wrapper before deployment. Without this layer, a system can be technically correct while failing compliance requirements.

## Layered accountability and evaluation

The layered structure allows each stage to be checked independently: whether the document store kept the right data and scored it correctly, whether the retriever recalled the target documents, whether the ranker produced a sensible order, and whether the generator stated the answer accurately. Evaluation splits along the same axis into recall quality, ranking quality, and answer quality. A miss, a correct hit followed by a sorting error, and a correct ranking followed by a distorted answer each correspond to metrics at a different stage. Latency and cost can likewise be observed per stage rather than through an overall P95 alone.

| Dimension | Haystack | LlamaIndex |
|---|---|---|
| How the system is split | component families | object families |
| Retriever and engine | pipeline components | query objects |
| Document and store | retrieval backend components | document, node and index objects |
| Best for | teams that want the chain split by processing stage | teams that want the system split by knowledge object |

Haystack is organized like a row of workstations; LlamaIndex resembles a tree organized around knowledge objects. The former lets each workstation be serviced in isolation, at the cost of having to schedule the line yourself. Separating the four responsibilities yields its main benefit by converting "the answer is poor" into four locatable faults: a recall miss, a ranking error, an illegal context, or a generation distortion. A fault that can be named is a fault that can be fixed.
`;export{e as default};