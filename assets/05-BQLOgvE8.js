var e=`---
title: Relation-enhanced LightRAG architecture for a course teaching assistant
date: 2026-09-03
category: ai-basics
summary: A course assistant case study on how relational questions justify LightRAG's four-layer structure, query modes and adoption boundaries.
tags: [framework, rag, retrieval, lightrag, architecture]
keywords: [course assistant, relation-enhanced retrieval, chapter dependency, knowledge graph, query mode]
draft: false
---

A course teaching assistant draws on lecture notes, assignment specifications and grading rules, and the distribution of its questions changes over a semester. Early questions concern term definitions and formula usage; later ones involve chapter dependencies, rule preconditions and cross-material comparison. The first group can be served by chunking plus vector retrieval. The second requires explicit relations among passages. This case study examines the conditions for relation-enhanced retrieval, the data layers it needs, the query strategies that route evidence, and the cost boundary for introducing a graph.

## Question distribution as the first criterion

The initial form of a course assistant is usually a document question-answering bot: whatever the notes say, it answers. At this stage the corpus is small, the questions cluster, and most answers fit on one page. A graph contributes almost nothing, because the cost of extracting entities and relations buys back answers that were already findable.

A workable test is the single-passage answer rate. If nine out of ten answers fit inside a single passage, the bottleneck lies in how the notes are organised, how questions are phrased, or whether students read the material, not in recall. Adding retrieval complexity at this point only raises indexing and query cost for the same answers.

When questions begin to cross passages, chapters and materials, the nature of the knowledge changes. Relations among concepts become the knowledge itself: this chapter depends on a result from the previous one, this grading rule assumes a precondition, two similar concepts differ at one specific point, and the review path for the whole course has a particular order. Such questions are not answered by any single page; their answer is a set of connections. Plain vector retrieval shows a structural defect here. Candidate passages are scored independently by similarity, with no constraint between them; as the candidate count grows, so does the chance that the model stitches unrelated passages into a false causal chain.

These errors are difficult to detect because the surface quality of the answer is often high. The text reads fluently, each quoted passage is accurate, and the break falls exactly at the point the student does not understand. The student cannot recognise the missing premise, so the incorrect explanation passes as a correct answer and is carried into the exam. At this point the assistant has changed kind: it is no longer merely a document QA system but a relation-enhanced course knowledge system. That judgement fixes the data structure and query design that follow.

## Four layers and five query modes

A reasonable structure separates chunks, entities, relations and query mode. Chunks preserve the lecture text and rules; they are the evidence source, and any quoted line in an answer must trace back to a specific chunk. Entities cover terms, chapters, concepts and assignment objects. Chapters and assignments are entities too, because dependency and containment relations connect them. Relations cover five link types: dependency, containment, contrast, precondition and citation, corresponding to prerequisites, chapter coverage of topics, distinctions between similar concepts, conditions under which a grading rule holds, and references between documents. Query mode is selected per question: entity-level questions go to local, whole-course structure questions go to global, and mixed needs use hybrid or mix.

LightRAG exposes five query modes: naive, local, global, hybrid and mix. Naive performs plain vector retrieval over text chunks. Local organises context around entity neighbourhoods and related source text. Global aggregates at the level of relation chains and themes. Hybrid merges local and global results, while mix adds naive retrieval to both. The choice of mode directly shapes evidence coverage, so it should be driven by question type rather than fixed to one value.

\`\`\`mermaid
flowchart LR
    Q[student question] --> M{query mode}
    M -->|specific entity| L[local: entity neighbourhood and source]
    M -->|overall structure| G[global: relation chains and themes]
    M -->|both| H[hybrid / mix]
    L --> E[evidence chunks and relation descriptions]
    G --> E
    H --> E
    E --> A[answer with citations]
\`\`\`

Among the four layers, errors in the first three carry the highest cost, while the fourth is the most often omitted. A system pinned to local returns fragments; pinned to global, it returns generalities; pinned to naive, it falls back to ordinary vector retrieval. Routing by question type is the precondition for the structure to pay.

## Returns, maintenance and decision order

High-value questions in a course setting are relational by nature. Students rarely ask what the second paragraph of section three says, because they can read it directly. A typical question is: this problem is blocking progress, which prerequisite is missing? Answering it requires tracing backwards along dependency edges. Plain vector retrieval struggles with such requests not because the model is weak but because the path is absent from the candidate set. In a graph, the request becomes a query that starts at an assignment node and walks several prerequisite and dependency edges.

Review provides a second source of return. The question of what the semester actually covered is not answered by a few passages but by a structure that orders every chapter by dependency. A graph query supplies a chapter-level map and saves the student the work of assembling notes. If the assistant's traffic stays with definitions and formula usage, the return does not cover the long-term cost of entity extraction, relation extraction and index maintenance.

## Adoption boundaries

Three situations argue for skipping the graph: FAQ traffic with one-to-one answers; direct concept questions with a single landing point; and a small corpus with simple relations, such as ten lecture files per course whose links a person can hold in mind. A fourth case is often overlooked: a course that changes every week. Graph updates and rebuilds involve additional semantic consistency checks, so frequent changes to notes, assignments and grading rules let maintenance exceed recall gains.

The order of work should therefore be: measure the question distribution first, quantify the share of relational questions, and only then decide whether to build a graph. Building the graph first and hunting for questions to justify it tends to prove only that the budget was spent.
`;export{e as default};