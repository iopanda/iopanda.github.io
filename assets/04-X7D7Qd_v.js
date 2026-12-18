var e=`---
title: vLLM serving: continuous batching, PagedAttention and the OpenAI-compatible API
date: 2026-09-02
category: ai-basics
summary: Explains why a resident HTTP service replaces script execution, how vLLM's continuous batching and PagedAttention work, and how to keep the endpoint compatible and safely bound.
tags: [model-inference, vllm]
keywords: [model serving, continuous batching, PagedAttention, KV cache, OpenAI-compatible API]
draft: false
---

Keeping a model resident behind an HTTP endpoint and invoking it inside a Python script are different engineering artifacts. The script loads weights, runs generation, prints, and exits; the service loads once, stays in memory, and answers requests from arbitrary clients. The change yields concurrency, reuse, and deployability at the cost of permanently occupied device memory, an additional network surface, and explicit lifecycle management. vLLM is an inference and serving engine built around the two main throughput bottlenecks of this setting: request scheduling and KV cache allocation.

## Script invocation and HTTP service boundaries

The baseline script treats the model as an in-process object: load weights, call \`generate\`, print, exit. That form suits a single evaluation run and excludes other callers. A caller must have Python, the same dependency set, and access to the machine; the GPU belongs to one process, and a second user waits until the first exits. Every run also pays a cold start: weights are read again and the CUDA context is rebuilt, so the GPU spends tens of seconds moving data rather than computing.

Serving replaces the function call with a network interface. The model process listens on a port and answers HTTP requests; a caller only constructs a request and parses JSON. Language and location no longer constrain access, and the model becomes a long-lived resource rather than a per-run artifact.

| Dimension | Script invocation | HTTP service |
|---|---|---|
| Callers | the author, same process | any HTTP client |
| Model loading | reloaded on every run | loaded once and resident |
| Concurrency | none; exclusive device memory | queueing, batching, multiple clients |
| Caller's requirement | Python and model code | a URL and JSON |
| Lifecycle | exits after use, no listener | resident process, one more port |

The costs are real: weights and KV cache occupy device memory continuously, each listening port adds an attack surface, and the process must handle startup, crashes, and concurrent scheduling. Serving and productisation remain distinct. Serving guarantees only that the model is reachable over the network; input validation, authentication, rate limiting, and health checks belong to a business layer above it, covered in later chapters.

## Throughput limits: static batching and KV cache

Autoregressive decoding emits one token per step. Prefill processes the whole prompt in parallel with high arithmetic density; decode advances a single token, so much of the device's time goes to reading weights and KV cache. With one request occupying the device, utilisation is necessarily low.

Batching is the obvious improvement, but naive implementations use static batching: a batch ends only when its slowest member finishes, earlier requests hold their slots while idle, and resources are reserved for the maximum possible length. Larger batches amplify tail idle time and over-reservation.

Requests cannot freely share cache because each one must store the key-value cache for its own history. The cache grows linearly with sequence length: for a 13B-class model in FP16, each token needs about 0.78 MB of K/V state, so a 2048-token sequence requires roughly 1.6 GB. As concurrency or context length rises, the cache approaches or exceeds the weights and becomes the dominant memory consumer. Allocation policy matters as much as size: naive servers pre-allocate one contiguous region per request at the maximum length, while the actual length may be a fraction of it. The PagedAttention paper measured that 60–80% of KV cache memory in such systems is wasted through over-reservation and fragmentation, with only about 20% holding token state. Wasted memory directly reduces the number of concurrent requests and therefore throughput.

## Scheduling and paging in vLLM

vLLM is an open-source inference and serving engine from UC Berkeley; the PagedAttention paper appeared at ACM SOSP 2023. The \`vllm serve\` command starts a Hugging Face model as an HTTP service. The engine does not alter model weights; it raises device utilisation through scheduling and memory management.

| Design | Bottleneck | Mechanism | Effect |
|---|---|---|---|
| Continuous batching | idle tail of static batches | schedule per decoding iteration; finished requests leave, new ones join | batch size no longer set by the slowest request; throughput rises |
| PagedAttention | pre-allocation waste and fragmentation | fixed-size blocks allocated on demand; a block table maps logical to physical positions | waste below 4% |
| KV cache management | total memory and long context | allocation controlled by \`max-model-len\` and \`gpu-memory-utilization\` | predictable, adjustable budget |

Continuous batching moves the scheduling unit from the request to the decoding iteration. At the end of each step, completed requests leave and new ones join. Its value is not a reduction in the prefill or decode steps of any request, but the elimination of idle time spent waiting for the slowest member of a static batch, so each forward pass covers exactly the set that can advance. Relative to static batching, it raises throughput and shortens waiting for queued requests; relative to serial execution at concurrency one, per-request computation is unchanged.

PagedAttention divides the KV cache into fixed-size blocks (16 tokens by default), allocates them on demand, and maps logical positions to physical blocks through a block table, following the model of virtual-memory paging. Attention reads scattered physical blocks according to that table while the logical sequence remains contiguous. The paper reports waste below 4%; the recovered memory becomes a larger effective batch. At equal latency, throughput exceeds FasterTransformer and Orca by 2–4×, and reaches up to about 24× the throughput of an unscheduled Transformers baseline. Parallel sampling and beam search can share prompt blocks through copy-on-write.

## Compatibility protocol and binding boundary

vLLM exposes OpenAI-compatible endpoints by default, principally \`/v1/chat/completions\` and \`/v1/models\`. Chat Completions has become a common convention for model services, supported by frameworks such as LangChain and Open WebUI and by SDKs in several languages. A local service implementing the same protocol can be addressed by existing tools without modification, and client code can switch between local vLLM and a hosted OpenAI endpoint.

A chat request consists of method, URL, headers, and a JSON body:

| Part | Example | Meaning |
|---|---|---|
| Method | \`POST\` | submit data, request generation |
| URL | \`http://127.0.0.1:8000/v1/chat/completions\` | service address and endpoint path |
| Header | \`Content-Type: application/json\` | the body is JSON |
| Body | \`model\`, \`messages\`, \`temperature\`, \`max_tokens\` | \`messages\` is an array of role and content; \`temperature\` 0 gives greedy decoding; \`max_tokens\` caps output |

The response contains top-level \`id\`, \`object\`, \`created\`, \`model\`, \`choices\`, and \`usage\`; the text sits at \`choices[0].message.content\`, and \`usage\` reports \`prompt_tokens\`, \`completion_tokens\`, and \`total_tokens\`. Recording these counts provides direct evidence for capacity planning. Setting \`stream: true\` returns incremental chunks over SSE; \`/docs\` serves a Swagger UI, and \`/v1/models\` doubles as a liveness probe.

The service must also choose a host and a port. The port defaults to 8000; if it is occupied, change it explicitly and update client addresses accordingly. The host determines reachability.

| Host | Reachable scope | Use |
|---|---|---|
| \`127.0.0.1\` | this machine only | practice and development |
| \`0.0.0.0\` | LAN and container network; the internet if mapped | behind a gateway, with authentication and TLS |
| a specific LAN IP | that subnet | trusted internal network |

vLLM provides no authentication by default, so any process that can connect may consume device time and read submitted prompts. Exposing an unauthenticated \`0.0.0.0\` listener to the public network opens both compute and request content. Practice on \`127.0.0.1\`; external exposure requires authentication, rate limiting, and a gateway. vLLM serving targets Linux with supported NVIDIA GPUs; macOS and Windows have no native support, so WSL2, a Linux container, or a cloud GPU instance is required.

## Smoke acceptance and common failures

Install with \`pip install vllm\` in a supported environment, then start the server:

\`\`\`bash
vllm serve Qwen/Qwen2.5-0.5B-Instruct --host 127.0.0.1 --port 8000
\`\`\`

Keep that terminal running and send a request from a second terminal:

\`\`\`bash
curl http://127.0.0.1:8000/v1/chat/completions -H 'Content-Type: application/json' -d '{"model":"Qwen/Qwen2.5-0.5B-Instruct","messages":[{"role":"user","content":"什么是主键？"}],"temperature":0,"max_tokens":80}'
\`\`\`

The JSON response should contain \`choices[0].message.content\`. Access \`/docs\` or call \`/v1/models\` to confirm liveness; stop the service with \`Ctrl+C\` in its own terminal rather than closing the window. Keeping server and client in separate terminals is the convention for the remaining serving chapters.

Record the start command, model ID, port, \`/v1/models\` output, and one chat response in \`reports/vllm-smoke-test.md\`, with the host confirmed as \`127.0.0.1\`. Acceptance requires JSON in a fresh terminal, failed requests after shutdown, and no tokens or private prompts in the report.

| Symptom | Action | Cause |
|---|---|---|
| \`Connection refused\` | read the server log, confirm startup finished and the port matches | not started, still loading, or wrong port |
| port conflict | change \`--port\` and the client address, or stop the occupying process | 8000 is taken |
| unsupported platform | use WSL2, a Linux container, or a cloud GPU instance | serving targets Linux with supported GPUs |
| out of memory | use a smaller model or lower the context limit | weights plus KV cache exceed memory |
| adapter or local path error | check the current official documentation | loading methods change between versions |

Serving addresses whether the model can be reached over the network, vLLM addresses throughput under concurrent requests, and host and port address the reachable scope. The three concerns are independent and should be designed and verified separately.
`;export{e as default};