var e=`---
title: Multi-index retrieval: knowledge domain governance and the boundary of agentic retrieval
date: 2026-09-03
category: ai-basics
summary: How LlamaIndex organises multiple indexes and data sources across knowledge domains, and where complex retrieval stops short of agentic retrieval.
tags: [framework, rag, retrieval, llamaindex, multi-index, workflow, agentic-retrieval]
keywords: [multi-index retrieval, multi-source ingestion, knowledge domain, query routing, agentic retrieval, workflow]
draft: false
---

Symptoms that appear months after a knowledge base ships rarely mean total failure. Recall becomes unstable, some questions keep hitting the wrong document, metadata filters accumulate one at a time, and changing one rule forces a rebuild of the whole index. These problems share a cause: the original single-index assumption is carrying differences beyond its design.

The minimal RAG setup begins with one document directory, one chunking strategy, one vector index, and one query engine. A real system soon encounters four kinds of difference: knowledge domains (FAQ, policy, lecture notes, database documentation), query patterns (factual questions, rule explanations, comparisons, summaries), update rhythms (some documents change daily, others rarely), and permission boundaries (some content public, some restricted to particular roles). Pushing all four into one index produces a systematic degradation caused by flattened boundaries.

## The limits of a single index

A single index is a reasonable choice while sources are homogeneous, query types are uniform, update rates are similar, and permission rules match. Its advantage is uniformity: one chunking strategy, one vector space, one retrieval path. The problem appears once differences accumulate, when one top-k must serve factual questions, policy citations, and comparison queries at the same time. Metadata filters grow with domain and permission, and both recall and evaluation become hard to attribute.

The degradation has characteristic signs. Overall recall shifts without a way to identify the domain responsible; a wrong answer gives no indication whether retrieval fetched the wrong content or whether content from different domains interfered in the context; a local update triggers a global rebuild and the change surface grows. What needs adjustment at that point is index organisation, and a more elaborate retrieval model will not fix it.

## How the object model extends

LlamaIndex supports incremental splitting through its object model. Different data sources correspond to different \`Document\` sets, different indexes hold different \`Node\` sets, different retrievers or query engines serve different domains, and \`RouterQueryEngine\`, \`SubQuestionQueryEngine\`, or workflow-style orchestration connects them. The README lists data connectors, indices, retrievers, query engines, and reranking modules as extendable modules, while agentic applications and workflows sit at a higher level of application organisation.

The ordering has practical value: complexity arrives one object at a time, so an early system does not have to accept a complete architecture diagram. Compared with frameworks that begin with a single pipeline, LlamaIndex first builds the world of documents and nodes and then lets query objects carry retrieval complexity.

## Unification decisions across many sources

The README stresses data connectors and over 300 integration packages, which makes many sources the normal case. Access itself is not the hard part; differences in parsing, update rhythm, metadata conventions, and permission models are. Four questions follow in order: whether sources share one node schema, one chunking strategy, one retriever, and one query engine.

The answers are usually not uniform. Policy clauses fit clause-level chunks that keep clause numbers, lecture notes fit section-level chunks that keep chapter structure, and FAQ entries fit question-answer pairs. Forcing one structure discards those semantics, and the cost appears gradually in retrieval quality and evaluation results. Sharing an index or a query engine implies stronger coupling and is justified only where query patterns genuinely coincide.

## Benefits and costs of domain splitting

Splitting indexes by knowledge domain is a governance decision. Typical combinations include lecture notes versus course policy, FAQ versus historical tickets, public documentation versus sensitive internal material, and structured database documentation versus unstructured prose. The benefits are clearer routing, per-domain recall tuning, lower metadata filter pressure, layered permission boundaries, and a bounded blast radius: a policy edit rebuilds only the policy index.

The costs are explicit as well: a routing layer, a cross-index query strategy, and a finer evaluation setup. Cost moves from being spread everywhere to a few places that receive deliberate investment. Evaluation granularity is another benefit. With per-domain evaluation sets, the content index measures concept coverage, the policy index citation accuracy, the FAQ index hit rate, and the assignment index formatting completeness.

### Four indexes for a course assistant

A course assistant splits into \`course_content_index\`, \`course_policy_index\`, \`faq_index\`, and \`assignment_index\`. Ordinary questions route to content, policy questions to policy, complex revision comparisons to sub-questions, and thin evidence triggers a lookup in FAQ or assignment briefs. The split follows differences: two domains need separation when their answering style, update rhythm, or permission boundary differs, while a difference in folder name alone offers limited benefit.

## Complex retrieval and the boundary of agentic retrieval

The README places agentic applications, workflows, retrievers, and query engines within one system, so retrieval acquires decision behaviour: try one retriever, judge the evidence insufficient, and switch to another; route to the FAQ, then discover the policy store is required; decompose into sub-questions and dispatch them to different engines. This behaviour sits between classic retrieval and a complete agent system.

Complex retrieval must be distinguished from agentic retrieval. Fixed hybrid search with reranking, fixed routing rules, and a fixed multi-index fallback can all be elaborate and remain deterministic: the same input produces the same path, which can be reproduced and evaluated offline. The system becomes agentic only when it dynamically selects a retriever, dynamically decides whether to decompose, dynamically combines query engines, and dynamically judges whether evidence is sufficient. The distinction affects three decisions: whether to use a deterministic pipeline or a freer query and workflow system, how evaluation is designed, and where guardrails and budget are set.

## Key points

- Single-index degradation comes from the stacking of knowledge domains, query patterns, update rhythms, and permission boundaries.
- LlamaIndex supports incremental splitting through combinations of documents, nodes, indexes, retrievers, and query engines.
- The key decisions for multiple sources are how far to unify node schema, chunking strategy, retriever, and query engine.
- Multiple indexes trade routing, cross-index querying, and finer evaluation for better recall tuning and a smaller invalidation surface.
- Complex retrieval under fixed rules stays deterministic; dynamic decisions mark the entry to agentic retrieval.
`;export{e as default};