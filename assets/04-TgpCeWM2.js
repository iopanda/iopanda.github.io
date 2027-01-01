var e=`---
title: Steady-state throughput, tail latency, and scheduler budgets
date: 2026-09-04
category: ai-basics
summary: How production load diverges from request benchmarks, how TTFT, TPOT, throughput, and P99 should be read together, and how scheduler budgets are derived.
tags: [framework, inference, serving, vllm, observability]
keywords: [TTFT, TPOT, tail latency, scheduler tuning, observability]
draft: false
---

Single-request latency measured in a benchmark diverges systematically from behaviour under production concurrency. With the same model and hardware, a rise in online users can leave requests waiting several seconds for their first token, after which output proceeds at normal speed. The first measurement describes one request; the second describes a queue. The questions that matter in production therefore change: does the system remain stable as concurrency grows, does time to first token degrade, can P99 slip out of control, and does scheduling break down under a particular workload shape? vLLM treats metrics and runtime tuning as part of the runtime so that these questions are handled during design rather than exposed after launch.

## Benchmarks versus production load

Single-request tests usually run at low concurrency with controlled request lengths and a stable cache state, so the measured value approaches the theoretical lower bound. Production traffic contains prompts and outputs of varying length, bursty arrivals, shared prefixes, and long-context requests, and the queue approaches saturation during peaks. When the workload shape changes, the previous configuration may no longer be optimal. Capacity assessment needs to cover the target concurrency range and length distribution rather than record a single peak.

## Reading latency and throughput metrics

TTFT, time to first token, measures the wait from request submission to the first token, which prefill and queueing time dominate. TPOT, time per output token, measures the interval between subsequent tokens and reflects the rhythm of decode. Throughput is the number of tokens the machine emits per unit time and maps directly to inference cost. Cache hit rate indicates whether prefix reuse is actually occurring. P99 characterises the requests hidden by the average.

The metrics need to be read together. Throughput falling while TTFT is unchanged usually means batches are not filling. TTFT doubling while TPOT holds steady points to queueing rather than computation. When TPOT begins to fluctuate, it is time to inspect speculative decoding acceptance rates and compute-utilisation measures such as MFU. Relying on any single metric supports a wrong conclusion: limiting concurrency always improves P99, and the cost shows up in the bill.

## Queueing behaviour behind tail latency

Averages are insensitive to long tails. If forty of five thousand requests stall for a dozen seconds, the average barely moves, while those forty users experience a visible service interruption. Tail latency is a queueing property: as a queue approaches saturation, waiting time rises steeply rather than linearly. A P99 regression rarely appears as a uniform slowdown; it usually consists of several minutes in which long requests arrive together, continue to block shorter requests behind them, and create a local congestion episode.

vLLM exposes these metrics through the \`/metrics\` endpoint, which brings service health into the monitoring surface and removes external probing as the only source of information. Placing latency, throughput, queue length, and cache-related counters on the same timeline is what separates a genuine traffic increase from a cache failure or a scheduling regression.

## Deriving a scheduler budget

Tuning commonly proceeds by editing a few configuration values and observing the result. vLLM's recipes documentation describes a different procedure: specify scheduler parameters, a target QPS, and TTFT and TPOT objectives, run a benchmark, and derive configuration recommendations from the results. The order is to establish the SLA and workload shape first, including request lengths, concurrency, and prompt repetition, then derive the scheduler budget. Once the token length distribution changes, the previous optimum may no longer be optimal.

Model selection and scheduling configuration are separate decisions. The model sets the capability ceiling, while scheduling determines how much useful throughput is achievable at a given latency target. When the service slows down, three checks come first: whether batches remain unfilled, whether long requests block short ones, and whether KV memory is too fragmented to support the expected concurrency. All three answers lie on the scheduling and memory side, where a model change usually offers no remedy.

## Responsibilities beyond the engine

vLLM is a strong inference engine with clear boundaries. Authentication and rate limiting are not its responsibilities and are usually handled by a reverse proxy and an external gateway. Multi-node and distributed inference raise operational complexity significantly. Disaggregated prefill/decode, LoRA, and co-resident models each increase the difficulty of scheduling and observability. The more configurable the system becomes, the more precisely its operators must understand what the monitoring data means.

One further requirement deserves early judgement: if an organisation's central problem is unified governance and operation of many models rather than serving one model well, a platform layer such as Triton may fit better than a stronger LLM engine. That is a difference in the primary problem, not in capability.

## Key points

- Benchmarks measure single-request behaviour at low concurrency; capacity planning must cover the production length distribution and concurrency range.
- TTFT, TPOT, throughput, cache hit rate, and P99 must be read together, since any single metric can support a wrong conclusion.
- Tail latency follows queueing behaviour: waiting time rises sharply near saturation, and the average conceals long-tail failures.
- Scheduler budgets derive from SLA and workload shape and are validated by benchmarks; a model change does not fix scheduling or memory problems.
- Authentication, rate limiting, and multi-model governance sit outside the engine and belong to a reverse proxy or platform layer.
`;export{e as default};