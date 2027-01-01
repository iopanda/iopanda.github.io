var e=`---
title: KV cache residency and scheduling in online inference
date: 2026-09-04
category: ai-basics
summary: A study of KV cache residency as the central capacity constraint, covering continuous batching, PagedAttention, prefix caching, chunked prefill, and disaggregated deployment.
tags: [framework, inference, serving, vllm, paged-attention, kv-cache]
keywords: [KV cache, continuous batching, PagedAttention, prefix caching, chunked prefill]
draft: false
---

The capacity and latency ceiling of online inference is set largely by the residency of KV cache across active sequences, while the cost of a single forward pass is secondary. vLLM lists PagedAttention, continuous batching, chunked prefill, and prefix caching as its central memory and scheduling mechanisms. That combination addresses the irregularity of online traffic in arrival time, sequence length, and prefix reuse. This section examines the problem each mechanism solves, how they divide the work, and the conditions under which prefill and decode are worth separating.

## The memory cost of KV cache residency

During autoregressive generation, every active sequence must hold the keys and values of its preceding tokens in GPU memory, and decoding reads that cache in append mode. Longer sequences and higher concurrency both increase the footprint, and the remaining memory determines how many sequences the server can still admit. Online services therefore often exhaust memory before compute is saturated: reserving space for the maximum possible length wastes capacity, while ad hoc allocation produces fragmentation that keeps concurrency from rising.

PagedAttention borrows the paging model from operating-system virtual memory. It divides the KV cache into fixed-size blocks and records, per sequence, the mapping from logical blocks to physical blocks. Blocks are allocated on demand and can be recycled, a sequence does not need a contiguous address range, and blocks within one sequence need not be physically adjacent. Fragmentation and over-reservation shrink, memory utilisation becomes a measurable and tunable quantity, and the impact of long-context requests on total capacity becomes easier to evaluate.

## Limits of static batching

Offline inference is usually organised around fixed batches: gather a number of requests, run them together, and admit the next group once the batch completes. This pattern suits throughput benchmarks, but it does not match how online traffic arrives. Requests arrive continuously and differ widely in length; some are in prefill while others are already decoding token by token. Waiting to fill a batch extends idle time, and binding different phases together forces short requests to wait behind long ones.

Continuous batching changes the scheduling unit from the batch to the decoding step. At the end of each step the scheduler decides which requests continue, which finish, and which new requests join. New sequences are absorbed as they arrive, and positions are released as soon as generation completes. GPU idle time falls and throughput becomes less sensitive to the length distribution, at the cost of maintaining request state, block tables, and batch composition at every step.

## Prefix caching and chunked prefill

Continuous batching governs the rhythm of admission and execution; two further sources of wasted work need separate treatment. System prompts, retrieved documents, and fixed templates are often shared across many requests. Without reuse, every request recomputes the KV of those prefixes and prefill grows with the duplication rate. Prefix caching retains the KV blocks of previously computed prefixes and reuses them when a matching prefix appears, so prefill runs only on the new suffix. Longer shared prefixes and higher duplication rates increase the benefit, but cached blocks consume memory, so the retention policy has to trade hit rate against capacity.

Long prompts pose a different problem. One large prefill can consume the entire schedulable token budget, leaving decoding requests to wait for several scheduling cycles and holding short requests in the queue as well; time to first token and tail latency both rise. Chunked prefill splits a long prompt into pieces and schedules them alongside other requests' prefill and decode work, allowing the two phases to interleave. Chunk size is a trade-off: overly small chunks add scheduling rounds and intermediate data movement that can cancel part of the gain.

## Disaggregated prefill and decode

Prefill is a parallel matrix computation with high arithmetic intensity. Decode processes one token per step and is limited mainly by memory bandwidth and scheduling latency. Because the two workloads stress the hardware differently, co-location may let the shorter of the two phases determine device efficiency at high load. Disaggregated prefill/decode places the two phases on separate instances and ships the KV produced by prefill to the decoding instances through distributed KV transfer. vLLM provides implementations and examples, so the approach has moved into engineering practice.

Disaggregation also adds complexity that has to be counted. The path a cached KV takes and the order in which requests arrive are not naturally aligned; which instance holds which block, and where a request should fetch it from, require explicit rules, and abstractions such as a lookup buffer exist for exactly that purpose. Cross-instance transfer consumes bandwidth and adds latency. For clusters with modest scale and concurrency, those costs can exceed the benefit of isolating the phases, and keeping all three stages in one process usually remains the default.

## Four inputs to capacity planning

Determining whether the bottleneck is prefill, decode, or KV residency starts with four quantities: average prompt length, average output length, the share of repeated prefixes, and concurrency. Long prompts with little reuse put pressure on prefill; long outputs expose the KV residency and bandwidth cost of decode; a high share of repeated prefixes enlarges the opportunity for prefix caching. Scheduler and memory settings should be derived from these measurements, following the benchmark-driven procedure documented in vLLM's recipes.

## Key points

- KV cache residency sets the concurrency ceiling of an online service, and paged management turns fragmentation and over-reservation into a tunable block budget.
- Continuous batching moves the scheduling unit to the decoding step, so admission and retirement do not wait for a batch to finish.
- Prefix caching removes repeated prefill over shared prefixes, while chunked prefill reduces head-of-line blocking by long prompts; both carry overhead.
- Disaggregated prefill/decode suits services large enough that co-location measurably limits efficiency, and network and transfer costs may offset the gain.
`;export{e as default};