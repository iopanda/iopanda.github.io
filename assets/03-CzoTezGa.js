var e=`---
title: RAG workload classes and typical selection mismatches
date: 2026-09-09
category: ai-basics
summary: Identifies framework fit from the dominant tension of five workload classes, and sets out four common mismatches, subsystem splitting and re-evaluation conditions.
tags: [framework, rag, retrieval, scenarios]
keywords: [business scenario, scenario mismatch, graph retrieval, real-time knowledge stream, retrieval pipeline, subsystem split]
draft: false
---

Reading framework documentation one at a time tends to produce an implicit ranking. Real projects rarely start with a framework choice; they start by asking what kind of system this is: how knowledge enters the system, how it is updated, how it is queried and how it is governed. Judging the workload costs less than reading five sets of documentation and decides more of the outcome.

This section presents five workload classes with their dominant tensions, lists four common mismatches, and discusses how a multi-workload system composes frameworks along subsystem boundaries. The central conclusion is that the workload is settled before the framework, and framework fit follows the dominant tension rather than a feature list.

## Priority of workload judgement

Framework-level comparison takes the framework as its unit; workload-level comparison takes the system as its unit. The former drifts into positional arguments about which framework is better, while the latter requires factual description of the system itself. Moving the question from whether a framework is good to whether the workload matches turns the discussion into something checkable.

The five classes are distinguished by dominant tension: object organisation, chain transparency and evaluation, governance and collaboration, graph retrieval, and freshness. The default framework for each class is not the only possible choice but the one with the highest fit and the least adapter work for that tension.

## Five workload classes and their tensions

Document- or knowledge-base-led. Sources are mostly documents, metadata covers chapters, courses and concepts, and the team requires programmable organisation of knowledge objects and query objects. The tension is object organisation; the default is LlamaIndex.

Production retrieval pipeline. Retrieval, reranking, filtering, routing and generation each require explicit control, and stable pipeline evaluation must make component replacement and chain tuning measurable. The tension is chain transparency and evaluability, which maps to Haystack.

Full knowledge platform. Heterogeneous documents arrive in quantity, dataset management, citation tracing, permissions, team sharing and retrieval testing must come together, and the team wants the whole platform rather than assembled parts. The tension is governance and collaboration, which maps to RAGFlow.

Relation-driven QA. Entity relations are dense, cross-document and cross-chapter concept links and structural relations drive answer quality, and questions such as which item depends on which, or which concepts are related, are poorly served by plain vector recall. The tension is graph retrieval, which maps to LightRAG.

Real-time knowledge stream. Announcements, FAQ and external material update at high frequency; update semantics outrank a one-off static index, and offline indexes expire continuously. The tension is freshness, which maps to Pathway.

| Workload | Dominant tension | Default framework |
|---|---|---|
| Document- or knowledge-base-led | Object organisation | LlamaIndex |
| Production retrieval pipeline | Chain transparency and evaluation | Haystack |
| Full knowledge platform | Governance and collaboration | RAGFlow |
| Relation-driven QA | Graph retrieval | LightRAG |
| Real-time knowledge stream | Freshness | Pathway |

The table converts choosing a framework into recognising a workload. Recognition requires only a description of the system's sources, update frequency and query shapes, which costs far less than evaluating five frameworks' documentation and interfaces.

## Four common mismatches

All mismatches share one root cause: the workload was misjudged, so everything downstream drifts. The four cases concern real-time behaviour, index partitioning, the necessity of graph retrieval, and abstraction level.

Treating a static document system as a live stream. Pathway is adopted while the data barely moves, and a streaming pipeline is maintained for a syllabus that is revised a few times per semester. Cognitive and operational costs both exceed what the workload requires.

Treating a complex retrieval system as single-index QA. Every knowledge domain is written into one vector store. Routing, reranking, permissions and citations blur together, and a failure cannot be traced to retrieval or to routing.

Treating graph retrieval as the default. LightRAG is adopted before entity density or graph value is confirmed. Extraction cost exceeds benefit, and the cost recurs with every new batch of data.

Treating a platform as a library, or a library as a platform. In the first case, platform capability is wanted but a highly programmable framework is chosen, and the team ends up assembling an incomplete platform. In the second, deep customisation is wanted but an integrated platform is adopted, and its boundaries constrain every step. The symptoms differ; the underlying fault is the same: the need for components versus a complete machine was never decided.

The first three mismatches are tool-selection errors; the fourth is an abstraction-level error. The abstraction-level error usually costs more, because it surfaces only when a new knowledge domain has to be added.

## Subsystem boundaries in multi-workload systems

A course assistant is a typical multi-workload system. Course material is document-led; the answering chain needs production evaluation; cross-chapter concept relations are relation-driven; announcements and FAQ form a live stream. All four characteristics are present and each genuinely matters.

Forcing one framework to cover every workload usually leaves the three non-primary subsystems implemented awkwardly, plus a body of code outside the framework that the framework was never meant to require.

Composing along subsystem boundaries is more realistic: course-material QA, announcements and FAQ, and relation queries each take their own framework, separated by a routing layer. Every subsystem matches its own framework, interfaces are explicit, and none constrains another.

The approach introduces a cost: several stacks must be maintained and the router must be written. Compared with making one framework carry four dominant tensions at once, that cost is usually lower.

## Splitting into subsystems

The operation is straightforward. Divide the system into subsystems, hold each against the workload table, mark its class and implied framework, then use the four mismatches as a checklist to look for signals that have already appeared.

One criterion helps during the split. If two subsystems each have a dominant tension expressible in a single sentence and the two sentences differ, they belong apart. If the tensions turn out to be identical, the split is too fine.

Workload judgement is worth doing first because of the cost gap: changing a judgement table takes an afternoon, while changing a retrieval architecture already in production takes a quarter.

## Key points

- Workload judgement rests on facts about the system and is more checkable than positional arguments about frameworks.
- The five classes are defined by dominant tension, and that tension determines framework fit.
- Among the four mismatches, the abstraction-level error costs most and surfaces during domain expansion.
- Multi-workload systems compose frameworks along subsystem boundaries at the cost of extra stacks and a router.
- Identical tensions mean the split is too fine; different tensions mean the subsystems should be separated.
`;export{e as default};