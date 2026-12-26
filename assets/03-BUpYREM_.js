var e=`---
title: The LlamaIndex query chain: retrievers, postprocessing, routing, and synthesis
date: 2026-09-03
category: ai-basics
summary: How LlamaIndex separates retrievers, node postprocessors, response synthesizers, query routing, and sub-question decomposition, and what each layer costs.
tags: [framework, rag, retrieval, llamaindex, retriever, query-engine, router, rerank]
keywords: [retriever, query engine, node postprocessing, reranking, query routing, response synthesis]
draft: false
---

A common misreading of retrieval-augmented generation treats retrieval as one top-k lookup and generation as a default call over the retrieved context. That compression mixes recall errors with synthesis errors, so a drop in evaluation gives no indication whether the retrieved content or the answer assembly failed. LlamaIndex makes the split explicit in its object layer: \`RetrieverQueryEngine\` holds the retriever, the response synthesizer, and the node postprocessors as separate fields; \`RouterQueryEngine\` separates the selector, the candidate query engines, and the summarizer; \`SubQuestionQueryEngine\` decomposes a complex question into sub-questions and dispatches each to a different query engine tool.

This section follows that chain to describe the mechanism and boundaries of its four layers, then examines the cost of routing and sub-question decomposition in a working system.

## Responsibilities along the query chain

The immediate benefit of the split is concrete responsibility. A retriever fetches nodes, node postprocessors filter, rerank, and compress what came back, and a response synthesizer composes the final output from the query and the nodes. These correspond to three questions answered in order: what to fetch, how to refine what was fetched, and how to assemble a readable answer. Retrieval is not answer generation, and retrieving enough evidence is not the same as finishing the answer.

The constructor of \`RetrieverQueryEngine\` is close to a literal transcription of the chain. It takes a \`BaseRetriever\`, an optional \`response_synthesizer\`, and a list of \`node_postprocessors\`, and composes \`retrieve()\` with \`synthesize()\` inside \`_query()\`. The structure implies that a usable RAG system depends on all three layers holding up; replacing the embedding model alone cannot compensate for a weak postprocessing or synthesis layer.

## Node postprocessing and context quality

The existence of \`_apply_node_postprocessors()\` as a separate method indicates that initial recall is usually not sufficient for generation. Typical operations include reranking, similarity filtering, keyword filtering, deduplication, compression, format normalisation, and citation enrichment. LlamaIndex supplies components for several of these, such as \`LLMRerank\`, \`SentenceTransformerRerank\`, \`SimilarityPostprocessor\`, \`KeywordNodePostprocessor\`, and \`SentenceEmbeddingOptimizer\`.

Teams frequently swap embedding models while leaving postprocessing empty. The result retrieves loosely relevant material, but the ordering is wrong, unrelated passages enter the context, and key evidence ends up at the edge of the window. With a bounded context window, raising top-k brings weakly related passages in alongside the relevant one and dilutes it. Filtering and compression should precede any blind expansion of recall size. Deduplication matters for the same reason: the same passage matched in several indexes is artificially upweighted.

## Response synthesis as a separate layer

\`get_response_synthesizer()\` shows that generation is abstracted as well. The query and nodes do not go straight into an unconfigurable call; they pass through an optional response mode, prompt templates, structured output types, and async, streaming, or multimodal forms. Common response modes include \`refine\`, \`compact\`, \`tree_summarize\`, \`simple_summarize\`, and \`no_text\`, which trade call count against context usage and summary quality.

The value of this separation is that retrieval quality and answer synthesis quality become two separately optimisable objects. When output is wrong, an architectural answer can point to insufficient recall or to distorted synthesis; without that distinction, tuning becomes guesswork. The synthesis layer also determines how citations are presented. The same set of nodes assembled by paragraph with numbered references and cited back per sentence differ in verifiability. Placing such decisions in the synthesizer keeps the change surface bounded when the consumption context changes.

## Query routing across knowledge domains

\`RouterQueryEngine\` selects one of several candidate query engines based on a selector and each candidate's metadata. It addresses heterogeneity in queries and knowledge domains: not every question belongs on one index, and not every domain belongs in one vector store. In a course assistant, concept questions belong to lecture notes, policy questions belong to course rules, and anything touching grade boundaries belongs behind an approval path. If all three share one top-k, metadata filters accumulate until no one can say which domain an answer came from.

| Question type | Route | Key move |
|---|---|---|
| Ordinary course questions | \`RetrieverQueryEngine\` | standard recall, reranking, and postprocessing |
| Policy and rule questions | dedicated engine selected by \`RouterQueryEngine\` | emphasise source evidence and citations |
| Comparison and exam review | \`SubQuestionQueryEngine\` | decompose, retrieve per sub-question, aggregate |

## The cost of sub-question decomposition

\`SubQuestionQueryEngine\` generates sub-questions, binds each to a target query engine, runs them separately, and lets the response synthesizer merge the results. The structure is already close to agentic retrieval, except that it stays inside the query engine object system rather than moving into an independent agent framework. It fits comparison and contrast, multi-document summarisation, cross-domain combined queries, and questions that naturally dispatch to different indexes.

Decomposition carries a cost. One decomposition produces multiple retrieval rounds and multiple synthesis calls, so latency and token consumption rise together. It suits offline review and deep consultation where a short wait is acceptable. Sending a single-point question such as a definition through the decomposition path misuses the tool.

Compared with Haystack, the difference is one of expression. Haystack has routing and branching as well, but it starts from the pipeline and represents complex retrieval as flow orchestration; LlamaIndex starts from objects and extends routing and sub-questions as members of the query object family.

One retriever, one top-k, and one prompt are usually enough at the start. The real question arrives once query types diverge: whether the system can extend along retriever → router → sub-question determines whether later work is a rebuild or an incremental extension.

## Key points

- Retrievers, postprocessors, and synthesizers have distinct responsibilities, and the split makes recall failures and synthesis failures separately diagnosable.
- Initial recall usually needs reranking, filtering, and compression; blind top-k growth dilutes useful context.
- Response synthesis is a configurable layer whose response mode and templates determine call count, context usage, and citation form.
- Queries spanning knowledge domains require routing, and \`RouterQueryEngine\` makes domain boundaries explicit as object relationships.
- Sub-question decomposition increases coverage for complex queries while adding retrieval rounds, latency, and token cost.
`;export{e as default};