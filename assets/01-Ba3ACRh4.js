var e=`---
title: vLLM as an inference serving engine: KV cache management and request scheduling
date: 2026-09-04
category: ai-basics
summary: Why vLLM is built as an LLM serving engine, with KV cache memory, request scheduling, and continuous batching at the centre of its design.
tags: [framework, inference, serving, vllm, architecture]
keywords: [serving engine, PagedAttention, continuous batching, KV cache, request scheduling]
draft: false
---

The vLLM repository describes the project as a fast and easy-to-use library for LLM inference and serving. When presenting performance, the README lists state-of-the-art serving throughput, PagedAttention, continuous batching, chunked prefill, and prefix caching; the number of supported model architectures is described separately in a support section. This organisation of information indicates that vLLM's primary problem is to build a runtime that can sustain a continuous stream of requests with high throughput and low waste.

## Offline inference and online serving

Offline inference asks a limited set of questions: given a prompt, can the model generate a result; can a single batch finish its computation. Once both are answered, the offline task is essentially complete. Online serving faces a different set of constraints: requests arrive at arbitrary times and must be queued, prioritised, or rejected; when requests of different lengths are mixed, GPU resources must avoid idling; KV cache must be organised to avoid memory fragmentation; and with many active sequences, throughput must remain at an acceptable level. These constraints are not determined by model semantics but by runtime scheduling and memory management.

A system that emits correct tokens can still be a poor service. Three requests illustrate the difference: one finishes after a short generation, one requires a long sequence, and one carries a long document. Under fixed batching, all three are either placed in the same batch, so every request waits for the slowest, or queued in order, leaving the GPU idle between arrivals. Production traffic exhibits exactly this mixture of lengths and arrival times. Treating correctness of generation and efficiency of service as the same concern is a common cognitive error in inference service design.

## Memory and scheduling at the centre

The dominant cost of LLM serving is not determined by arithmetic alone. Three overheads must be accounted for: the memory occupied by the attention KV cache; scheduling waste caused by request length differences; and mutual interference between the prefill and decode phases. These overheads cannot be removed by optimising a single kernel; they require system-level resource management.

vLLM's core design turns memory fragmentation, request concurrency, and sequence scheduling into explicit data structures and observable behaviour. PagedAttention manages KV cache memory allocation, continuous batching manages request admission and completion, chunked prefill controls how long prompts enter the system, prefix caching reuses repeated context, and the OpenAI-compatible API server handles the external protocol. Combined, these capabilities move the system from a library function plus a web server to a complete inference runtime. PagedAttention, for example, divides the KV cache into fixed-size blocks whose physical locations need not be contiguous, so memory is allocated on demand instead of reserving the maximum length for each sequence. This also explains why the same model can show markedly different throughput and latency when called through \`generate()\` and when served through vLLM. The model weights are unchanged; memory management, request scheduling, and caching strategy are not.

The value of this design is not a kernel improvement of a few percentage points. It is the conversion of decisions previously based on intuition into objects with names, interfaces, measurements, and tuning parameters. How memory is partitioned, how requests are ordered, and how prefixes are reused each correspond to explicit data structures and metrics, so performance discussions can be grounded in measurement.

## Division of labour with neighbouring frameworks

| Framework | Primary question | Difference from vLLM |
|---|---|---|
| SGLang | How to execute structured generation and programmatic reasoning at high performance | vLLM addresses LLM API serving first |
| TensorRT-LLM | How far execution can be optimised within NVIDIA environments | vLLM is closer to a general LLM serving runtime |
| llama.cpp | How to achieve portable inference on local and edge devices | vLLM targets online serving rather than the edge |
| Triton | How to manage multiple models and backends on one platform | vLLM is an engine aimed at LLMs |

The table describes differences in primary questions and abstraction levels, not in capability ranking. A team using TensorRT-LLM may still require the serving capabilities of vLLM, and the reverse relation also holds. Selection should examine the execution path, the serving runtime, and platform governance separately, avoiding the extension of an advantage at one layer into an overall conclusion.

## Adoption conditions

Signals favouring vLLM include: a requirement to expose a large model as an online API; concurrency and throughput becoming key metrics; memory utilisation directly affecting cost; a need to integrate with existing ecosystems through an OpenAI-compatible interface; and a priority on serving efficiency rather than building complex platform governance first. For one-off batch jobs or portable inference on edge devices, the complexity of this runtime may not yield corresponding benefits.

Before selection begins, the service's key parameters should be recorded: concurrency, P95 latency, model size, context length, and the proportion of repeated prompts. These parameters help answer the central question: is the primary constraint whether the model can generate, or whether the service can sustain traffic. If that question is answered incorrectly, subsequent architecture choices inherit the error.

## Key points

- vLLM's primary goal is a runtime for LLM serving under continuous request arrival, not merely a single-generation interface.
- Online serving constraints arise from KV cache memory, request length variation, and the interaction between prefill and decode.
- PagedAttention, continuous batching, chunked prefill, prefix caching, and a compatible API server together form the runtime.
- Differences from SGLang, TensorRT-LLM, llama.cpp, and Triton lie in primary problems and abstraction levels, not capability ranking.
- Selection should be preceded by explicit targets for concurrency, P95 latency, model size, context length, and repeated-prompt proportion.
`;export{e as default};