var e=`---
title: A multi-domain retrieval architecture for course assistants with LlamaIndex
date: 2026-09-03
category: ai-basics
summary: A layered LlamaIndex design for a course assistant, covering knowledge domains, chunking, metadata, indexes and query-engine routing.
tags: [framework, rag, retrieval, llamaindex, architecture]
keywords: [multi-domain retrieval, metadata governance, query-engine routing, node chunking, retrieval-first architecture]
draft: false
---

A course assistant answers questions that mix several kinds of evidence. "Can the chapter 3 assignment still be submitted late?" names a chapter, an assignment type and a policy. The student is asking about the boundary of a rule, not about lecture content. If the retriever returns a lecture paragraph as supporting evidence, the answer will be fluent and still wrong. The first design decision is therefore the division of knowledge sources, not the division of conversational roles.

Teams often begin by imagining several agents: one for lecture notes, one for rules, one for approvals. The division is not unreasonable, but while the retrieval layer is unreliable, more agents only enlarge the failure space. A bad answer becomes hard to attribute to routing, retrieval or generation. Seen through the LlamaIndex object model, the course assistant is a retrieval system spanning several knowledge domains, and its central task is to bring each source into the index at the right granularity and under the right permissions.

## Knowledge domains and document classes

Domain design precedes role design. The knowledge sources are lecture notes, an FAQ, course policy and assignment briefs. The four classes carry different semantics, and storing them together blurs metadata design, index specialisation and routing explanation at the same time.

| Source | Typical content | Reason for a separate domain |
|---|---|---|
| Lecture notes | chapter material, definitions, examples | carries concept questions |
| FAQ | frequent questions and misconceptions | supports short, high-hit answers |
| Course policy | assignments, grading, late submission, exam boundaries | authoritative rule semantics |
| Assignment briefs | tasks, formatting, submission rules | operational semantics |

Once the sources are separated, metadata fields have a clear origin, query engines can use different retrieval and synthesis settings per domain, and routing decisions become easier to explain. Compressing all four classes into one index degrades those three capabilities together.

## Chunking per domain

Chunking parameters should not be global. The structure of each document class determines the useful retrieval granularity. Lecture notes split well by section, paragraph or topic block. The FAQ should split by question-answer pair, since two questions in one chunk reduce hit precision. Policy documents should split by clause or article, because answers must cite a specific clause. Assignment briefs should split by task, submission requirement and grading note.

Different domains, different granularity: this is the direct reason the node layer carries domain-specific responsibility. Chunking parameters also invalidate existing indexes when they change. The first version may be coarse, but parameters belong in configuration rather than scattered scripts, and each document class should keep its own configuration so that changing the FAQ split does not disturb the rest of the corpus.

## Metadata as a governance layer

Every node should carry at least \`source_type\` (lecture, faq, policy, assignment), \`chapter\`, \`topic\`, \`course_id\`, \`version\`, \`visibility\` and \`updated_at\`. These fields serve routing and filtering, chapter-level precision, course-version tracking, permission boundaries and freshness decisions respectively.

\`updated_at\` is the field most often omitted and the one least safe to omit. Course syllabi change every term, and students frequently ask whether a rule still applies this term. Without a timestamp, expired and current rules sit close together in vector space, and the retriever cannot separate them. Metadata must be written at ingestion time. Adding it later, when permissions first become necessary, cannot be backfilled onto existing nodes; the ingestion pipeline has to be rerun in full.

## Index layers and query-engine routing

Start with two indexes, one for course content and one for policy. A fuller split contains \`course_content_index\`, \`policy_index\`, \`faq_index\` and \`assignment_index\`. Lecture notes and rules have different semantic distributions, and concept questions and policy questions need different query logic. Separating the indexes early makes permission filtering, reranking and evaluation simpler to implement.

Query engines dispatch by question type. Ordinary course questions use \`course_content_index.as_query_engine()\` with reranking and postprocessing. Policy questions use the policy index and produce output grounded in source text and citations. FAQ questions query the FAQ index first and fall back to content or policy when hits are weak. Comparison and revision questions use \`SubQuestionQueryEngine\`, or wrap several query engines as tools in a combined call. \`RouterQueryEngine\` selects the path.

Postprocessing enforces quality constraints. A course assistant must cite the right chapter, exclude expired rules, avoid conflating FAQ answers with formal policy, and avoid presenting assignment instructions as course theory. Node postprocessors should drop stale nodes, drop nodes whose \`source_type\` does not match the requested domain, raise the ranking weight of authoritative policy documents and remove duplicated passages. Retrieval quality depends on the top-k hits and on how the node set is organised afterwards.

## Boundaries of a retrieval-first architecture

Concept questions, policy citations, high-hit FAQ answers, revision summaries and assignment explanations are all served more reliably by a retrieval-first design, and they are easier to evaluate: hold the index fixed, vary the question set, and measure hit rate and citation accuracy. Evaluation of an agent layer usually requires judging trajectories and retry decisions by hand. Building the measurable layer first gives a team a dependable baseline.

An agent framework layer becomes appropriate when requirements extend to multi-step tool calls, write operations, complex approvals and cross-session memory. That order is not conservatism; it controls rework cost, because an agent layer amplifies uncertainty while the retrieval layer is still unstable.

A complete system has five layers:

| Layer | Content |
|---|---|
| Document | lecture notes, FAQ, policy, assignment briefs |
| Ingestion | reader → chunking → metadata enrichment → cache → docstore and vector store |
| Index | one index per knowledge domain |
| Query | four query engines plus \`RouterQueryEngine\`; \`SubQuestionQueryEngine\` for complex questions |
| Output | response synthesis, citations and source nodes, then a decision on whether an agent or approval layer takes over |

The assistant looks like a chatbot in its interface and behaves like a knowledge system in its structure. Once the knowledge layer is stable, an agent layer can attach as needed; reversing the order usually forces the retrieval layer and the interaction layer to be rebuilt once each.
`;export{e as default};