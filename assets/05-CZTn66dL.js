var e=`---
title: A RAGFlow knowledge-layer architecture for a course assistant
date: 2026-09-03
category: ai-basics
summary: Splitting course materials into typed datasets and governing metadata, permissions and retrieval testing turns a course assistant into a maintained knowledge platform.
tags: [framework, rag, retrieval, ragflow, architecture]
keywords: [course assistant, dataset partitioning, chunk template, retrieval testing, knowledge governance]
draft: false
---

The usual starting point for a course assistant architecture is a single box labelled "knowledge base", into which lecture notes, FAQs, assignment briefs and grading rules are imported on the grounds that all of them are course material. That assumption ignores differences in structure, permissions and update frequency. Once the system runs, the failures appear: a question about late submission returns a flexible-sounding paragraph from the lecture notes, and a request for the chapter three rubric returns a public course description. The knowledge was not organised, only stored together. Within RAGFlow, the problem should be stated as how to compile these materials into a knowledge platform that is visible, testable, shareable and traceable.

## Dataset partitioning

A workable layout uses four datasets, one per kind of knowledge:

| Dataset | Contents | Reason for separation |
|---|---|---|
| Lecture notes | chapter text, formulas, figures | chunking must follow chapter structure |
| FAQ | frequent questions with settled answers | requires fast, precise retrieval |
| Course rules | grading, late submission, academic conduct | stricter permissions and citation requirements |
| Assignment briefs | requirements and deadlines | frequent version changes |

Merging them into one dataset removes the ability to differentiate permissions. Rules are usually restricted to lecturers and administrators, while the FAQ can be public to the whole school; a single dataset permits only one visibility setting. The second consequence is a chunk template conflict: lecture notes need cuts along heading levels, the FAQ takes one question-answer pair per chunk, and assignment briefs take one assignment per chunk. One template serving three structures forces a compromise on at least one of them.

## Chunk templates and document structure

This is where template-based chunking proves useful in a real deployment. Lecture notes arrive as mixed PDF and slide files containing formulas, figures, headers and footers; rule documents consist of clauses whose hierarchy is carried by numbering; FAQs are question-answer pairs with natural boundaries. RAGFlow's deep document understanding and visual chunking make the quality of a split observable rather than something inferred after a wrong answer.

For lecture notes the goal is to preserve the argument: a derivation must not be cut in half, and a caption must remain with its figure. The FAQ has the opposite goal; smaller chunks retrieve more precisely, and one answer per chunk is ideal. For rule documents, clause boundaries must remain intact, because separating clause 3 from its exceptions and retrieving only the first half produces a wrong answer.

A direct way to check a template is to read the chunks in order. If a lecturer cannot identify the topic of a chunk, a retriever is unlikely to select it accurately either. The step usually takes under half an hour and avoids many rounds of parameter adjustment.

## Metadata and permission configuration

Metadata should include at least the following fields:

\`\`\`yaml
source_type: lecture | faq | rule | assignment
chapter: chapter identifier
course_id: course identifier
version: document version
visibility: public | internal | restricted
\`\`\`

The first four fields support location, traceability and version replacement; the last determines visibility. The visibility field serves two places at once: scope filtering during retrieval and citation display in answers. A student should not receive an answer that cites a file they cannot open; this is a security incident rather than a usability issue.

The permission split should follow the three-layer model: public teaching material and the FAQ are shared, rules and sensitive material are restricted, and lecturers and administrators hold broader resource operation rights. The same dataset can yield different results for different roles across the three dimensions.

## Retrieval test coverage

Retrieval testing should cover four question types: typical conceptual questions, high-frequency FAQ questions, rule-boundary questions and comprehensive review questions. Their failure causes differ. Conceptual questions usually fail through poor chunking, FAQ questions through duplicated or stale answers, rule-boundary questions through an overly wide retrieval scope, and review questions through insufficient single-chunk context that requires assembly across chunks.

The diagnostic order should be fixed as parsing, chunking, metadata and retrieval parameters, with the model considered only after those are excluded. The order follows the cost of repair: a parsing error requires re-running the pipeline, while a parameter error requires changing one value.

A small number of test questions is sufficient. Keep two or three real questions per type, record the chunk each should retrieve, and run them after every template or parameter change. At that point most disagreements become specific: one question's retrieval result moved from the third chunk to the fifth.

## Criteria for a knowledge platform

After this case is complete, the system resembles neither a script nor a monolithic framework but a continuously maintained knowledge asset: lecture notes have a named owner, the FAQ is maintained on a schedule, rule changes pass through approval, and every change is followed by a retrieval test.

It is also an operational object. Chunks are visible, tests are executable, permissions are configurable, and failures can be attributed to a specific layer. Chat, Search and Agent are consumers of this knowledge layer, sharing it through different entry points.

The test of the architecture is simple: when course content changes, the material and templates in the knowledge layer are what changes, not a piece of code. If that holds, the knowledge has been compiled into a platform; if not, the system is still a script assembled from several retrievers and lacks an operations layer.

## Key points

- Course materials should be split into separate datasets by knowledge type to isolate permissions, chunk templates and update cadence.
- Chunk templates must match document structure and be validated by reading the resulting chunks for semantic completeness.
- Metadata fields support retrieval targeting and visibility control; permissions should follow the three-layer model of membership, sharing scope and operation rights.
- Retrieval testing covers four question types and diagnoses in the order parsing, chunking, metadata and parameters, using a fixed regression set.
`;export{e as default};