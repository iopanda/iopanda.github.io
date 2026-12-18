var e=`---
title: Load testing and capacity planning for inference services: percentiles, throughput and failure rates
date: 2026-09-02
category: ai-basics
summary: Defines concurrency, throughput, latency percentiles and failure rates, then walks through a load test, its interpretation, degradation checks, and the limits of rate limiting and alerts.
tags: [model-deployment, load-testing]
keywords: [inference load testing, throughput, latency percentiles, concurrency, capacity planning]
draft: false
---

Speed is only a surface property of a healthy service. What a client observes is latency, produced by concurrency, queueing, and failures. Capacity planning has to answer how many requests the service can carry within acceptable latency and failure rate. That answer comes from measuring the service itself, not from the model names and numbers in someone else's report. A load test reproduces the request stream under controlled load and records the metrics, turning sporadic observation into comparable data.

## Concurrency, throughput, latency and failure

The four concepts measure different aspects of the service, and mixing them yields capacity conclusions that look plausible but are wrong.

| Concept | Definition | Where observed | Value of interest |
|---|---|---|---|
| Concurrency | requests not yet finished | client | number of requests issued at once |
| Throughput | requests completed per unit time | server | completed per second |
| Latency | time from submission to answered response | client | P50 and P95 |
| Failure rate | failed requests as a share of all requests | results | non-2xx or timeout |

Concurrency and throughput are not the same: concurrency is the number of unfinished requests, while throughput is what actually completes per unit time. As concurrency grows, requests queue at inference steps and at forwarding, so per-request latency rises, and throughput does not grow without bound. Observing all three together shows whether the service is idle, saturated, or overloaded.

Capacity is not a fixed quote derived from parameter count. Model size sets the per-step computation and memory occupancy, quantisation sets the bytes of weights and KV cache, sequence length sets the scale of attention and KV cache, hardware sets compute and bandwidth, request shape sets the load mix, and the engine's implementation sets scheduling efficiency. The final number can only come from measurement in the target environment. Percentiles exist to show the distribution. If nine requests take 100 ms and one takes 10 s, the mean is 1.09 s, P50 is 100 ms, and P95 is 10 s. Reporting only the mean hides that one request in ten was extremely slow; an SLO should be discussed in percentiles that reflect what users perceive.

## Purpose and design of the test

The purpose is not to push the service until it breaks, but to find the acceptable load range and make its behaviour beyond that range explicit. The questions are: how much concurrency can be sustained within a latency threshold, how latency changes as concurrency rises, where saturation appears, and in what form failures arrive. A test without a failure rate and a latency threshold produces only a more expensive graph.

| Design point | Convention | Purpose |
|---|---|---|
| Single variable | change only concurrency; keep model, input length and timeout fixed | remove confounding factors |
| Stepwise increase | start at 1, then 2, then 4 | observe the bend in the curve |
| Recovery between steps | wait between levels to avoid leftover effects | reduce measurement bias |
| Complete records | keep latency and failure ratio for each level | judge supportable concurrency |

The test should also monitor device memory, CPU, and RAM: when memory keeps growing, rule out a leak before discussing a concurrency ceiling, otherwise contamination and stress cannot be separated. The model, hardware, prompt length, output cap, and version must be identical across levels; otherwise the numbers are not comparable.

\`hey\` is a load generator written in Go that can stress a URL. Confirm service health before increasing concurrency, or all the pressure lands on an unavailable dependency:

\`\`\`bash
hey -n 40 -c 2 -m POST -H 'Content-Type: application/json' -d '{"question":"What is a primary key?"}' http://127.0.0.1:8080/ask
\`\`\`

In the command, \`-n 40\` is the total request count, \`-c 2\` the concurrency, \`-m\` and \`-H\` set method and headers, \`-d\` carries the question, and the trailing address is the business API. A low-concurrency request to \`http://127.0.0.1:8080/health\` and an \`nvidia-smi\` memory reading before and after the run confirm that the dependency is available and how memory changed.

## Steps, observation and tabulation

The procedure is fixed: start vLLM and the business API, confirm the health check passes, then run \`-n 20 -c 1\` and \`-n 40 -c 2\` in order, escalating to \`-n 80 -c 4\` if needed. Each command reports percentile latencies, throughput, and failure counts. If 503 appears as concurrency rises, check whether the inference service is still running and whether memory is exhausted before raising concurrency further.

| Concurrency | P50 latency | P95 latency | Throughput | Failures |
|---|---|---|---|---|
| 1 | 80 ms | 120 ms | 11 req/s | 0 |
| 2 | 150 ms | 300 ms | 19 req/s | 0 |
| 4 | 700 ms | 2.4 s | — | 503 |

Latency rises with concurrency, throughput climbs and then flattens, and failures begin at concurrency 4. The \`-c 1\` throughput of 11 req/s means 11 completions per second under serial execution; at \`-c 2\`, throughput of 19 req/s is less than double, so the service does not scale linearly. If the target is P95 no more than 1 second, concurrency 2 still has margin, while concurrency 4 exceeds the threshold and shows failures, so the recommendation is 2. Throughput reported at a level with failures is not a valid capacity figure, because it counts only the requests that survived.

The mechanism behind rising latency sits inside generation. A request splits into prefill and decode: prefill processes the whole prompt in parallel and sets time to first token, while decode generates token by token and sets the output phase. Longer prompts and longer outputs mean longer single-request time. As concurrency increases, KV cache and scheduling competition delay each token, so latency rises and failures appear.

When writing results to \`reports/load-test.md\`, record the health check, the commands for each level, and the metric table, and state the conclusion and its trade-offs. Latency distributions are usually right-skewed: most requests are fast and a few are slow, so P50 and P95 should be reported together; a mean alone hides the tail.

## From curve to supportable capacity

The curve yields a capacity conclusion within the measured range and cannot be extrapolated to arbitrary hardware or traffic. Capacity planning turns the conclusion into executable constraints: set the concurrency ceiling as a rate-limit threshold, return 429 for traffic above it, and alert on latency or queue growth before the ceiling is reached, so requests do not silently time out.

Degradation proceeds in three layers, ordered by rising cost. The first limits concurrency at the entrance, admitting a small number of requests and queueing or rejecting the rest. The second shortens generation, lowering \`max_tokens\` and input length to reduce decode steps per request. The third evicts inactive sessions from KV cache, freeing memory for concurrency. Load-test data sets the trigger for each layer, and together they ensure that an overloaded service returns an explicit error instead of hanging.

Capacity is not an alias for parameter count; it is an empirical result under a specific load. The same model can differ by an order of magnitude in capacity between short question answering and long-form generation, and the report must state the input shape under which the number was measured. Trigger values derived from the curve should also be revisited when the model, hardware, or prompt distribution changes, because a configuration tuned to one shape does not transfer to another.

## Boundaries and scope

The test targets only the demonstration service at \`127.0.0.1:8080\`. Pressuring production endpoints without authorisation can make a service unavailable or incur cost, so testing belongs on the local machine or an explicitly authorised environment. Pressure should reach the supported range without unlimited parallelism, to avoid affecting devices shared with other users.

The boundary also covers the scope of conclusions: the test proves only how the service under test behaves under the stated conditions, not how another machine, another load shape, or another model would behave. Fixed concurrency from \`hey\` is steady load, while real traffic usually has bursts; the conservative recommendation to choose the level that meets the target is buffer for those bursts. If a level could not be measured for environmental reasons, record it as not measured rather than extrapolating upward from lower levels.

Finally, the role of a load test is measurement, not repair. When P95 degrades, its value is a map of which level broke and why. Packaging, monitoring, and improvement are the subject of the next chapter; before that, the service's behaviour needs to be known within a stated range.
`;export{e as default};