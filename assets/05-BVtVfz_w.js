var e=`---
title: A Haystack architecture for a course teaching assistant: multi-domain retrieval and routing
date: 2026-09-03
category: ai-basics
summary: A course assistant handles FAQ entries, course concepts and regulations as three distinct retrieval tasks; an explicit routed workflow makes recall, ranking, evaluation and handoff inspectable and maintainable.
tags: [framework, rag, retrieval, haystack, architecture]
keywords: [Haystack, retrieval-augmented generation, conditional routing, hybrid retrieval, human handoff, workflow orchestration]
draft: false
---

A course teaching assistant commonly begins as a persona prompt: answer accurately, cite evidence, and admit uncertainty. The demo performs well; after launch, the same assistant may explain last semester's late-submission rule with the fluency of the current one. Such failures reflect retrieval scope, version control and missing evaluation rather than tone.

Viewed through Haystack's component-and-pipeline model, the first questions shift from role division to request classification, document recall, routing among FAQ entries, course content and regulations, and the placement of reranking, prompt construction, generation, evaluation and logging. In this framing, the assistant is best implemented as a multi-route, multi-component and evaluable retrieval workflow.

## Why the domains are separated

Pooling all three domains in one document store is cheap initially and costly later. FAQ entries are short answers, judged by hit rate and latency. Course content is conceptual and benefits from semantic matching and stronger reranking. Regulations depend on authority and boundaries, where a conservative correct answer outranks a fluent wrong one.

In pipeline terms, each domain needs its own retriever, filters, reranking settings and possibly prompt builder. They belong on the graph as three branches, not as an if statement inside a shared node. Update cadence supports the split: FAQ entries may change weekly, course content tracks the term, and regulations change once per term with broad effect. Separate chains allow independent index strategies, rebuild schedules and regression suites, so one change does not disturb the other two.

## Main chain and routing conditions

A typical chain runs from query classification and routing through domain retrieval, merging and ranking, prompt construction, generation and answer construction, and finally evaluation and logging:

\`\`\`mermaid
flowchart LR
    A[query classifier and router] --> B{question type}
    B -->|FAQ| C[BM25 retrieval]
    B -->|concept| D[embedding or hybrid retrieval]
    B -->|policy| E[BM25 with metadata filter]
    C --> F[merge and ranker]
    D --> F
    E --> F
    F --> G[prompt builder]
    G --> H[chat generator]
    H --> I[answer builder]
    I --> J[evaluation and logging]
\`\`\`

The three chains differ in retrieval configuration and emphasis:

| Chain | Retrieval | Emphasis |
|---|---|---|
| FAQ | BM25 or keyword search | a smaller top_k, hit rate and speed over coverage |
| Course content | embedding or hybrid | semantic questions, a strong reranker |
| Regulations | BM25 with metadata filters | authoritative clauses first, citations preserved in the answer |

The table indicates that the assistant cannot be covered by a single retriever: its query distribution naturally contains several retrieval styles, and forcing one parameter set across three domains leaves at least two of them compromised. The classifier can evolve incrementally. Start with keywords and a whitelist, then replace them with a small model or an embedding classifier once misclassification samples accumulate. As long as the routing interface is unchanged, replacing the classifier leaves the three downstream chains untouched.

Routing conditions can remain plain. Requests containing words such as grade, score, privacy or delete go to the sensitive or policy chain; rules, late submission and grading criteria go to the policy chain; what, why and difference go to the content chain; frequent short questions go to FAQ. The value of the rules is not their number but their visibility and testability: written on the graph, they can be tested individually and adjusted against business feedback; buried in a prompt, even the classification outcome becomes a guess. The router's else branch should default to the conservative side, for example sending unclassifiable requests to the regulations chain rather than treating them as concept questions.

## Sensitive requests and human handoff

Requests that need a person usually involve grades, privacy, unclear permission boundaries, or regulation readings likely to be contested. In Haystack, such requests can become a dedicated route branch, or a pipeline breakpoint combined with an outer approval flow. Placement is the key: human handoff should be a node in the workflow, not an after-the-fact glance at a finished answer. A node leaves records, supports frequency statistics and can be improved; a retrospective glance offers little observability.

Human involvement also produces samples: every handoff records a real case, and accumulated cases can become new routing rules or FAQ entries. The handoff rate therefore has a basis for sustained reduction, provided handoff is part of the chain design.

## Evaluation layers and fault attribution

The main failures fall into four classes: recalling a passage from the wrong chapter that still looks similar; treating an FAQ entry as official policy; quoting an expired regulation; and giving a plausible but thinly supported answer to a complex question. Each maps to a different repair layer, so evaluation should explicitly include ranking and post-filtering, retrieval recall evaluation, context relevance evaluation, and faithfulness evaluation of the final answer. With these in place, a wrong answer can be decomposed into four questions: did routing misclassify, did retrieval miss, did ranking discard relevant evidence, or did the generator distort the evidence?

Debugging should proceed top-down because upstream checks are cheapest: routing and retrieval errors usually surface under targeted tests, whereas generator errors are hardest to falsify because their output usually looks reasonable. The teaching-assistant case suits Haystack because it combines several retrieval styles, multiple knowledge domains, explicit route conditions, and clear needs for evaluation and observability, without requiring a complex knowledge-object model or a multi-role structure first.

## Key points

- The three retrieval chains are separated by query type and authority requirements, then configured and iterated independently.
- Routing conditions, fallback branches and human handoff all belong on the graph as explicit workflow nodes.
- Layered evaluation attributes errors to specific components and makes failures locatable and verifiable.
- Default routing leans conservative, sending unclassified requests to the regulations chain.
`;export{e as default};