var e=`---
title: A selection matrix for RAG frameworks: first language, data shape, and operational cost
date: 2026-09-09
category: ai-basics
summary: Compares LlamaIndex, Haystack, RAGFlow, LightRAG and Pathway by first language, data shape, query shape and operational needs, with reverse signals for ruling candidates out.
tags: [framework, rag, retrieval, matrix]
keywords: [selection matrix, first language, data shape, query shape, reverse elimination, operational cost]
draft: false
---

Framework selection discussions often end in subjective assessments: each participant reports that a framework works well, yet no shared dimension is established. A more reliable method places the candidates in one comparison table so that every row answers the same question and every difference becomes checkable. This section compares five retrieval frameworks; the ordering follows not feature count but the core vocabulary each framework uses to describe a system, followed by three further judgements on data shape, query shape and operational needs.

That core vocabulary is the framework's first language. It determines which objects, interfaces and default paths the framework exposes, and which capabilities the adopter must supply. Distinguishing the ability to implement a flow from the fitness to own a responsibility is the precondition for using the matrix.

## First language as a design focus

The five frameworks occupy different abstraction levels: document objects, pipelines, platform governance, graph structure and dataflow.

| Framework | First language | Solves first | Framework type |
|---|---|---|---|
| LlamaIndex | Document / Node / Index / QueryEngine | How knowledge becomes a queryable object | Document and query object framework |
| Haystack | Component / Pipeline / Router | How a retrieval chain is orchestrated and evaluated | Retrieval workflow framework |
| RAGFlow | Context Engine / Dataset / Testing / Sharing | How to obtain a complete knowledge platform directly | RAG platform / engine |
| LightRAG | Entity / Relation / Chunk / Query Mode | How lightweight graph structure improves recall | Lightweight graph-enhanced RAG |
| Pathway | Stream / Incremental Update / Freshness | How answers stay fresh while data keeps changing | Real-time dataflow framework |

LlamaIndex treats documents, nodes, indexes and query engines as first-class objects, with a default path that runs from document splitting through index construction to querying. Haystack organises retrieval steps as components, pipelines and routers, and makes evaluation and replacement component-granular. RAGFlow treats datasets, retrieval testing, citations and sharing as platform objects. LightRAG describes graph-enhanced retrieval through entities, relations, chunks and query modes. Pathway describes change through streams, incremental updates and freshness.

All five frameworks can implement a retrieval-augmented generation (RAG) flow, but their default abstractions are not equivalent. The cost of implementing a requirement in a given framework depends on whether the requirement sits inside the framework's first language or outside it: inside, a native component carries it; outside, the adopter writes an adapter or assumes the responsibility directly.

## Data shape and query shape

Selection starts with the shape of the input data. Five shapes — document-dominated with rich metadata, components requiring explicit wiring, heterogeneous documents under governance pressure, dense entity relations, continuously changing data — imply different default paths.

| Data shape | More natural route | Why |
|---|---|---|
| Mostly documents, knowledge base, rich metadata | LlamaIndex | Organise document and index objects first |
| Multiple processing components needing explicit wiring | Haystack | The clearest component and pipeline boundaries |
| Many heterogeneous documents, demanding parsing and governance | RAGFlow | Obtain the context engine, parsing, testing and sharing directly |
| Dense entity relations, strong cross-document structure | LightRAG | Graph-enhanced retrieval matches the query shape |
| Data itself keeps flowing in and out | Pathway | Update semantics outrank a one-off build |

The second judgement concerns what kind of question the system answers. Single-domain QA, multi-domain routing, complex comparison with sub-question decomposition, citation-first governance platforms, relation-driven path queries, and near-real-time QA all map to different framework preferences.

| Query shape | Framework preference |
|---|---|
| Single-domain document QA | LlamaIndex / Haystack |
| Routing across multiple knowledge domains | LlamaIndex / Haystack |
| Complex comparison, sub-question decomposition, cross-index synthesis | LlamaIndex |
| Governance-heavy, visual chunking, citation-first platform | RAGFlow |
| Relation-driven queries, cross-entity paths | LightRAG |
| Near-real-time QA where freshness outranks index precision | Pathway |

Each judgement has a characteristic misapplication. The first is designing a static, rarely updated corpus as a streaming system, or designing continuously changing data as a one-off static index: the former gains no incremental update semantics and misallocates maintenance effort, while the latter keeps returning stale content between rebuilds. The second is misaligning query shape with retrieval mechanism, for example sending cross-entity relation queries to ordinary top-k vector recall, where the retrieval layer lacks the required expressiveness from the design stage, or handing a chain that needs stable pipeline evaluation to a platform's default configuration, where the gap usually appears at the first model swap.

## Operators and maintenance cost

The party that maintains the system after launch, the change workflow and the verification method also determine selection. Governance and operational needs fall into four groups: developer-maintained code-first work, explicit in-team evaluation and component replacement, unified dataset and sharing management, and update and consistency governance.

| Governance / operational need | More natural route |
|---|---|
| Maintained by developers, valuing code-level programmability | LlamaIndex |
| Explicit in-team evaluation, chain tuning, component replacement | Haystack |
| Dataset management, permissions, sharing, testing and citations in one | RAGFlow |
| Evaluating graph extraction, graph updates and graph queries | LightRAG |
| Persistence, replay, freshness and consistency governance | Pathway |

RAGFlow and Pathway diverge most in this dimension: the former addresses knowledge-platform operations, including datasets, permissions and collaboration workflows; the latter addresses dataflow operations, including update scheduling, replay and consistency. The two kinds of operations require different skills, different on-call practices and different orders of fault investigation, so they belong in the same evaluation.

## The comparison matrix

Compressing the dimensions into strongest point, biggest cost, best fit and worst fit produces a matrix for direct comparison. For quantification, a candidate can be treated as a weighted scoring problem:

$$
S(f)=\\sum_{i=1}^{m} w_i\\,r_i(f),\\qquad \\sum_{i=1}^{m} w_i=1
$$

Here $w_i$ is the weight of a dimension such as data shape, query shape or operational need, and $r_i(f)\\in[0,1]$ is the fit rating of framework $f$ on dimension $i$. The formula exists to make weights explicit; if the weights are left unstated or equal across dimensions, the matrix degenerates into a subjective ranking.

| Framework | Strongest point | Biggest cost | Best fit | Worst fit |
|---|---|---|---|---|
| LlamaIndex | Strong organisation of knowledge and query objects | Architectural judgement falls to the adopter | Document- or knowledge-base-led systems | Cases that only need a ready-made platform |
| Haystack | Transparent retrieval chains, clear evaluation and componentisation | Heavy pipeline mental model and entry cost | Production retrieval workflows | Minimal QA demonstrations |
| RAGFlow | Complete platform experience with citations, testing and sharing | A heavy platform layer whose boundaries constrain flexibility | Teams that need a full knowledge platform quickly | Lightweight local code experiments |
| LightRAG | Lightweight graph-enhanced retrieval for relation-dense knowledge | Graph extraction and storage add complexity | Relation-driven and graph-enhanced QA | Simple systems with no graph requirements |
| Pathway | Strong live-retrieval semantics under continuous change | Over-engineering for a static corpus | Real-time knowledge streams and incremental updates | Low-frequency static document libraries |

The cost column carries more information than the strength column. Capabilities can be added in later versions; costs persist: LlamaIndex charges in architectural decisions, Haystack in pipeline overhead, RAGFlow in platform boundaries, LightRAG in graph extraction and storage complexity, and Pathway in over-design for data that rarely moves.

## Reverse elimination

Scoring candidates from the positive side tends to cause indecision; ruling candidates out is usually faster.

| If the system… | Rule out first |
|---|---|
| Is largely static and updated infrequently | Pathway (look at LlamaIndex / Haystack first) |
| Answers simple questions in a single knowledge domain | RAGFlow, LightRAG (look at LlamaIndex / Haystack first) |
| Has sparse entity relations and needs no cross-document relation queries | LightRAG |
| Requires deep programmability and no platform boundaries | RAGFlow |
| Needs explicit control and evaluation at every step of the retrieval chain | Haystack first, before a platform |

The procedure is to derive one or two candidates from the earlier tables, then use this table to check whether either should be struck out. If one candidate remains, confirm that its biggest cost is acceptable before committing. The value of the matrix is not that it crowns a winner but that rejection reasons become recordable and reviewable, so later maintainers can recover the rationale behind the original trade-off.

## Key points

- The first language determines the objects and interfaces a framework exposes, and where adapter work will occur.
- Data shape and query shape are independent judgements; misaligning them degrades retrieval quality directly.
- Operational needs deserve the same weight as features, because the maintaining party sets long-term cost.
- The biggest cost matters more than the strongest point, since cost is rarely removed by later releases.
- Reverse elimination gives a recorded basis for the frameworks not chosen.
`;export{e as default};