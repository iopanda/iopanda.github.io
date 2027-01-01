var e=`---
title: LlamaIndex ingestion pipelines: chunking, metadata, and storage layering
date: 2026-09-03
category: ai-basics
summary: How LlamaIndex IngestionPipeline structures transformations, metadata, caching, and storage layering, with a layered design for a course-assistant corpus.
tags: [framework, rag, retrieval, llamaindex, ingestion, chunking, metadata]
keywords: [ingestion pipeline, document chunking, metadata, transformation cache, docstore, vector store]
draft: false
---

The output quality of a retrieval-augmented generation system is constrained before any model call. Chunks that cross sentence boundaries, metadata without a version number, an index that still holds an outdated policy, and a transformation re-run with no way to tell which results remain valid are all ingestion problems. LlamaIndex treats ingestion as a module in its own right, and the module's interfaces encode a specific division of labour between transformation chains, caches, document stores, and vector stores.

The section uses \`IngestionPipeline\` to show how these layers constrain one another.

## The scope of ingestion

Introductory material presents ingestion as four steps: read the file, split it, embed the chunks, write to the store. The sequence runs, but it also fixes which content can be retrieved, how coarse the retrieval unit is, whether metadata supports filtering, how updates are tracked, whether the index refreshes incrementally, and where to trace a cause when evaluation degrades. Ingestion therefore forms the structural basis of the retrieval system.

The imports in \`llama_index/core/ingestion/pipeline.py\` indicate the intended scope: \`Document\` and \`BaseNode\`, \`TransformComponent\`, \`SentenceSplitter\`, \`IngestionCache\`, \`BaseDocumentStore\`, \`BasePydanticVectorStore\`, alongside hashing, multiprocessing, async transformations, and metadata modes. Together they point to a goal that goes further than mapping documents to nodes: turning a corpus into a node stream that can be cached, transformed, stored, and traced.

## Transformation chains and the role of chunking

\`run_transformations()\` and \`arun_transformations()\` apply a sequence of \`TransformComponent\` objects to a sequence of nodes. Each transformation may be backed by a cache, the same nodes may pass through several structural steps, and the order of those steps changes the result. Splitting is one transformation in this model. Metadata enrichment, context extraction, structural conversion, denoising, and derived node generation belong to the same chain.

The design imposes two constraints. A splitting strategy should not be hard-coded as the only entry point, since later metadata enrichment or context expansion would then require rewriting the main path. The chain should also be evaluable, so a recall change after a new transformation can be attributed to that step. A minimal working example follows:

\`\`\`python
from llama_index.core.ingestion import IngestionPipeline
from llama_index.core.node_parser import SentenceSplitter

pipeline = IngestionPipeline(
    transformations=[SentenceSplitter(chunk_size=512, chunk_overlap=64)],
)
nodes = pipeline.run(documents=documents)
\`\`\`

## Metadata and storage layering

Metadata participates in several parts of LlamaIndex: the transformation hash reads node content through \`MetadataMode.ALL\`, and content assembly and response construction read it as well. Field design determines whether filters can be expressed, which course and chapter a passage belongs to, version traceability, multi-tenant or permission-scoped isolation, and whether a citation can reach the original document. Chunk quality and metadata quality must hold together: an index with reasonable boundaries and inconsistent metadata retrieves broadly relevant content while being unable to establish its currency or visibility.

Metadata fields need not be exhaustive at the outset. Source, chapter, and version cover most retrieval and audit requirements; freshness, visibility, and classification can be added when a filtering requirement appears, applied to existing nodes rather than requiring a new structure.

\`IngestionPipeline\` accepts both a docstore and a vector store, on the assumption that the source and structural semantics of documents and nodes need one layer of storage while embeddings and vector search results need another. Minimal prototypes often treat the vector store as the entire source of truth, and the cost appears when an original passage must be recovered, a metadata version checked, or one document type rebuilt incrementally with no document-level record.

## Cache semantics and invalidation

The cache mechanism centres on \`get_transformation_hash()\`. The function concatenates each node's \`get_content(metadata_mode=MetadataMode.ALL)\` output, serialises the transformation into a dictionary, removes unstable values, and computes a SHA-256 digest over node content together with the serialised transformation. A hash hit reuses the cached result; a miss runs the transformation and writes the result back.

The implementation states the invalidation conditions explicitly: any change to node content, metadata, or the transformation definition changes the hash, so old results stop being reused, while fields unrelated to the transformation are excluded by unstable-value cleanup. For a knowledge base the value of caching lies in reproducibility and a bounded invalidation surface. Bulk re-imports, repeated runs of the same transformation, small edits that should not force a full rebuild, and confirmation of which results become invalid after a transformation change all depend on the equivalence relation defined by the hash. Without this layer an index cannot state which version of the rules produced it.

## Ingestion under production constraints

Production ingestion has to handle scale and throughput. The source uses \`ProcessPoolExecutor\`, \`multiprocessing\`, and async transformations for process-level parallelism on batch paths, indicating that ingestion is expected to be a heavy, long-chain offline task. \`VectorStoreIndex.from_documents(documents)\` suits quick validation, but it hides the transformation chain, the chunking strategy, metadata enrichment, cache invalidation, cross-source consistency, and storage layering.

A course-assistant knowledge base can be organised in four layers:

| Layer | Responsibility |
|---|---|
| Input | lecture notes, FAQ, course policy, assignment briefs |
| Transformation | cleaning, splitting, metadata enrichment (course, chapter, version, visibility), optional context expansion |
| Storage | docstore keeps source and document semantics; vector store keeps retrieval content and vectors |
| Cache | reuse cached results for stable documents; re-run only affected nodes on local updates |

This division lets later reranking, routing, tenant filtering, and citation tracing extend an existing structure. Lecture notes change once or twice a semester while FAQ entries are added weekly; cache reuse and incremental refresh let the two rhythms run in parallel without coupling. Chunk granularity, metadata fields, and the hashing scheme are decisions with high change cost and should have their basic rules fixed early.

## Key points

- Ingestion determines retrieval granularity, filtering capability, update tracking, and error attribution before any model call.
- Chunking is one operation in the transformation chain, sharing that layer with metadata enrichment, context extraction, and structural conversion.
- The transformation hash covers node content, metadata, and the transformation definition; the cache supports both reproducibility and controlled invalidation.
- Document stores and vector stores carry different semantics; merging them exposes gaps in source recovery and incremental rebuilds.
`;export{e as default};