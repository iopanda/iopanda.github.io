var e=`---
title: Recall units and graph-aware retrieval in LightRAG
date: 2026-09-03
category: ai-basics
summary: LightRAG expands the recall unit from text chunks to chunks, entities, and relations, explaining the addressable structure that relational questions require and the costs that extraction and graph maintenance introduce.
tags: [framework, rag, retrieval, lightrag, entity, relation, chunk]
keywords: [graph-aware retrieval, entity relation extraction, chunk retrieval, relation chain, retrieval unit]
draft: false
---

A standard chunk-based retriever facing the question of whether a constraint in chapter three and an exception in chapter five describe the same rule often returns several passages that are individually correct and jointly contradictory. The qualifier linking the two is severed during chunking, and the information required for an answer exists in no single passage. LightRAG addresses the problem by expanding the recall unit from text chunks to chunks, entities, and relations, so retrieval preserves semantically similar text while also locating relation chains worth placing in the context.

The change is not merely two additional indexes. It alters the shape of questions the system can answer: retrieval asks not only which text is most similar, but also which entities occur and which relations deserve to be traversed. The expansion also introduces failure modes. Extraction quality, update semantics, and the apparent authority of erroneous relations all affect the reliability of the final answer.

## Text chunks and source-text recall

Text chunks have a specific task: return a source passage, preserve its detail, and support direct quotation. When a question concerns the exact wording of a document, the answer must match the source character for character; any abstraction reduces its value.

The limits of this unit are equally specific. Chunking uses length and structural boundaries as its main constraints, and semantic boundaries can only be approximated. A definition may span two chunks, a rule's precondition may sit on the previous page, and an exception may hide in a table note. A chunker does not model those dependencies; it works with length and separators.

Chunk retrieval is therefore close to optimal for finding a similar passage and close to ineffective for connecting two separately discussed matters. The information needed for the latter was never written in one place, and changing the block size does not fix that; larger blocks only add noise. A text chunk is a container for evidence, not an organization of knowledge. It records what a passage says, not how two passages relate.

## Entities and relations as addressable structure

Entities and relations supply that missing layer. An entity converges the same object from different paragraphs and documents into one node: the same term, the same section, and the same assignment point to the same place regardless of where they occur. A relation records the connection type explicitly, such as dependency, containment, contrast, precondition, or citation.

The value of this layer is addressability. A relation in prose is implicit and must be inferred after reading both passages. A relation in a graph is an object that can be queried directly: given a start node and a type, the system retrieves the edge and the descriptions at both ends. Relational questions then become answerable, including connections between concepts across documents, dependencies between rules, comparisons and generalizations over two options, and the chain behind a conclusion. The answer to such questions has the shape of a path rather than a passage.

## Identifying relational questions

Three kinds of question expose the ceiling of pure chunk retrieval. Asking how A relates to B requires one or more edges between them. Asking how chapter three connects to chapter five requires a dependency chain across sections. Asking which preconditions constrain a rule requires the set of incoming edges.

In all three cases, the information is distributed across paragraphs, documents, and concept nodes. Raising top-k does not help because the missing element is not more candidates but the connections among them.

Conversely, questions about the meaning of an error message or the parameters of an interface gain almost nothing from a graph. The answer resides in one text chunk, and retrieving that chunk completes the task; adding entity resolution only adds another point of failure. The practical test is how many questions require the edge rather than the passage.

## Costs and failure modes

The costs of graph enhancement are real and differ from ordinary engineering costs. Extraction quality depends on the model: the same passage may yield different entity sets on two runs, and the same entity pair may be extracted with the relation direction inverted. That variation cannot be removed entirely through parameter tuning; it is inherent to the approach.

Updates, deletions, and rebuilds carry higher complexity. Text is tree-like: editing a paragraph edits a paragraph. A graph is mesh-like: changing one node can affect its neighborhood, and deleting a document requires deciding what happens to the edges it contributed. Once corpus changes accumulate, rebuilding the graph is often cheaper than patching it, but a rebuild pays extraction costs again and requires reconciling old and new structures.

The most serious risk is that an erroneous relation misleads retrieval. A wrongly retrieved chunk still gives the model an opportunity to notice that it does not fit the question. A wrongly retrieved relation arrives with the appearance of structure, as if the knowledge had been curated, and the model is less likely to doubt it. Error presented as authority is the most underestimated risk in this design.

## How the three layers work together

The three units are not parallel indexes but a pipeline from question to evidence. The question is classified first. Questions about a specific entity and its local context use local retrieval, starting from the entity and collecting chunks in its neighborhood. Questions about a broad theme or a relation chain use global retrieval, descending from the relational structure. Questions requiring both use hybrid and merge the candidate sets.

After merging, the answer still returns to the source text. Entities and relations point the way; chunks supply the evidence. An answer assembled only from triples loses conditions, tone, and examples, which are exactly what determines whether a rule applies. This is why the graph should not replace chunks. Its value lies not in possessing a graph but in relations that deserve to be addressed on their own.

## Key points

- Text chunks preserve source details and direct quotation, and their segmentation by length or structure leaves cross-passage connections missing.
- Entities converge identical objects and relations make connections explicit, together forming an addressable structure.
- Relational question types have answers shaped as paths, and raising top-k cannot supply missing edges between candidates.
- Extraction variability, update semantics, and the credibility of erroneous relations are the main costs of graph enhancement.
- Local, global, and hybrid retrieval differ in starting point, and all routes must return to chunks for evidence.
`;export{e as default};