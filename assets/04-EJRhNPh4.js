var e=`---
title: A retrieval framework selection card for a course assistant
date: 2026-09-09
category: ai-basics
summary: Uses a course assistant to split knowledge sources into four sub-problems and record framework fit, rejection reasons, orchestration and re-evaluation conditions.
tags: [framework, rag, retrieval]
keywords: [selection card, subsystem split, routing, orchestration layer, graph retrieval, retrieval framework]
draft: false
---

Method, comparison matrix and workload table need to collapse into a document that can be reviewed directly. This selection card applies them to a course assistant, mapping the earlier judgements onto concrete sub-problems and recording the basis for each choice.

The conclusion comes first: the system should not rely on a single framework. It consists of four sub-problem classes assigned to LlamaIndex, RAGFlow, LightRAG and Pathway, with Haystack threaded through as an orchestration and evaluation layer. Most real knowledge systems take this composed shape.

## Sub-problems and framework assignment

The knowledge behind a course assistant is not one shape. Split by workload, it yields four sub-problems with different dominant tensions.

| Sub-problem | Core trait | Framework |
|---|---|---|
| Course material QA | Lecture notes, PDFs and slides; fairly static structure; rich metadata (chapter, course, concept) | LlamaIndex |
| Full knowledge operations platform | Multi-teacher collaboration, traceable citations, retrieval testing and permission isolation, with minimal assembly | RAGFlow |
| Cross-chapter concept relations | Questions such as which prerequisites relate to a concept, or which premises a rule depends on | LightRAG |
| Announcements, FAQ and rules | High-frequency updates to notices, answering rules and external material; static indexes expire quickly | Pathway |

Production retrieval pipelines are absent from that column because they are not a separate knowledge source but a cross-cutting evaluation and orchestration capability, treated separately below.

## Judgement basis and rejection reasons

Course material QA goes to LlamaIndex. The dominant tension is how documents, nodes and indexes are organised so that both single-domain and cross-concept questions work. RAGFlow is rejected because the material is fairly static and platform-level multi-user collaboration and permission governance are not yet required. LightRAG is rejected because concept density in the material has not reached the point where graph retrieval is necessary. Pathway is rejected because the material changes rarely, so freshness is not the problem.

The knowledge operations platform goes to RAGFlow. The dominant tension is several teaching and operations roles maintaining one knowledge base, with traceable citations and out-of-the-box parsing, retrieval testing and sharing. LlamaIndex is rejected because the team does not want to assemble permissions and collaboration itself. Haystack is rejected because the requirement has moved beyond explicit chain tuning to full governance.

Cross-chapter concept relations go to LightRAG. The dominant tension is prerequisite dependencies and concept links between knowledge points, which plain vector recall does not cover. LlamaIndex and Haystack are rejected because their default paths lean on vector recall and relation-heavy queries need extra assembly. Pathway is rejected because the problem is relational structure, not freshness.

Announcements, FAQ and rules go to Pathway. The dominant tension is continuously changing data whose answers must update, rather than an index rebuilt on a schedule. The other three frameworks are rejected because they assume relatively stable knowledge and would leave the system in a loop where the index has not refreshed and the answer is stale.

None of these four judgements compares feature lists. Each asks which layer fails first for that class of sub-problem.

## Position of the orchestration and evaluation layer

If the team needs explicit retrieval quality evaluation on any subsystem — an A/B test of two reranking strategies, for instance, or a comparison of hybrid retrieval against pure vector search — Haystack's role is not to replace the four frameworks but to sit above one subsystem as an orchestration and evaluation layer.

Concretely, in the course material chain, Haystack's pipeline receives LlamaIndex retrieval output and places it in a production path whose components can be evaluated and replaced. LlamaIndex still organises retrieval; Haystack owns evaluation and orchestration.

The five frameworks are therefore not always mutually exclusive options. Haystack appears frequently as a chain governance layer beside other frameworks, because laying every step out as a testable, replaceable component is its design focus.

## Request routing and layered structure

The four subsystems are not isolated. A student question travels roughly one path through the system.

The first step is routing: is this a course material question, a platform collaboration question, a concept relation question, or an announcement and FAQ question. A mistake at this step wastes everything downstream.

Course material questions go to LlamaIndex's query engine, with Haystack's pipeline inserted when that chain needs production evaluation. Concept relation questions go to LightRAG's graph retrieval. Announcement, FAQ and rule questions go to a Pathway-driven real-time index, so answers do not go stale because the index has not refreshed.

If the knowledge base also needs multi-teacher collaboration, citation tracing and permission isolation, RAGFlow can wrap the whole system as a knowledge operations layer managing sources and team workflow, while the retrieval capabilities underneath are reused. The order is operations outside, routing in the middle, retrieval inside.

## Re-evaluation conditions

A selection card is not permanent; several changes can unsettle the judgements above.

If concept density in the course material rises sharply, for example when the curriculum comes to depend heavily on prerequisite chains, part of the material retrieval may need to migrate to LightRAG. If announcements and FAQ turn out to change only a few times per semester, Pathway's real-time semantics lose value and a lighter option deserves evaluation. If the team shrinks and multi-role collaboration and permission governance are no longer needed, RAGFlow's platform value declines, and dropping one framework to maintain becomes a net gain.

Every re-evaluation should return to the method layer: decide first whether the dominant tension changed, and only then whether a new framework appeared. New frameworks are normal; a changed dominant tension is the signal.

When adapting the card to another system, three items must be written down: the dominant tension of each sub-problem, the framework chosen, and the reason the others were rejected. The third is skipped most often and carries the most long-term value, because it determines whether later maintenance means adjusting architecture or explaining the original design.

## Key points

- The course assistant comprises four sub-problem classes assigned to four frameworks.
- Haystack works as an orchestration and evaluation layer and does not replace the other frameworks.
- The routing layer classifies each question before dispatching it to a subsystem.
- Re-evaluation is triggered by a changed dominant tension, not by a new framework release.
- The selection card must record rejection reasons so later maintenance stays traceable.
`;export{e as default};