var e=`---
title: Training, inference, and serving: objectives and engineering constraints
date: 2026-09-02
category: ai-basics
summary: Pretraining and post-training shape the model, inference targets latency and throughput, and serving turns inference into an authenticated, metered and reversible online system.
tags: [pretraining, fine-tuning, inference, serving, kv-cache]
keywords: [pretraining, supervised fine-tuning, KV cache, continuous batching, quantisation]
draft: false
---

A trained model is not yet a deliverable. Training watches a loss curve; serving must handle authentication, rate limits, logging, rollback and latency complaints, none of which a loss curve can answer. Training, inference and serving have different inputs, time scales and optimization objectives, and conflating them hides the resource structure and where the costs come from.

## Three stages

Write the model as \`y = f(x; θ)\`. Training adjusts the parameters θ. Inference holds θ fixed and computes y for a new input. Serving wraps inference into an online capability that runs around the clock, authenticates callers, meters usage and can be rolled back.

| Stage | Activity | Time scale | Cost shape | Cost of failure |
|---|---|---|---|---|
| Training | learn parameters from large data | weeks to months, offline | thousands of GPUs, one large outlay | restart and lose compute and time |
| Inference | fixed parameters, forward pass per request | milliseconds to seconds, online | one to tens of GPUs, continuous usage | one request is affected |
| Serving | organize inference into an operating system | continuous, around the clock | GPUs plus gateway and storage operations | all users and service quality |

The stages produce different outputs: training produces weights, inference produces text, and serving produces a capability that can be provided continuously. Training optimizes throughput, inference optimizes latency, and serving optimizes availability, safety and cost control.

## Throughput versus latency

Training prioritizes throughput and does not treat latency as a primary metric. Data is prepared in large batches, runs may take a long time, and failed jobs resume from checkpoints. The objective is gradients per unit of compute and convergence speed, so training typically feeds thousands of examples at once to raise GPU utilization.

Inference prioritizes latency because a user is waiting online. A request usually carries one input, and an extra hundred milliseconds can be noticeable. Inference is measured by how fast one request returns and how many requests can be served per unit time, so response time is protected even when the GPU is underutilized.

For the same weights, a training forward pass is combined with backpropagation and parameter updates, and memory occupancy is several times that of pure inference. This explains why training needs a cluster while a 7B model can sometimes be served on a single consumer card.

Serving adds an engineering layer above inference: how callers are identified, how quota is enforced, how failures are detected, how a degraded release is rolled back and whether capability is declining under continuous evaluation. Making a drug in a laboratory and building a factory, clearing regulators and supplying a market are different competencies. A model that trains successfully but cannot ship stably usually lacks these engineering steps rather than algorithmic ideas.

## Pretraining and post-training

Training usually proceeds in two stages. Pretraining is self-supervised: it predicts the next token over a large unlabelled corpus, and the model absorbs language patterns and world knowledge from web pages, books, papers and code. Language ability is hard to obtain through human annotation because trillions of tokens cannot be labelled one by one, whereas next-token prediction supplies labels for free and scales continuously.

Pretraining produces a base model. It mainly continues text and does not naturally follow a question-answer format, but it carries the foundation for later capabilities. The cost includes trillions of tokens, thousands of GPUs and months of time; public material reports that Meta used up to about 16,384 H100 GPUs to train Llama 3 405B, while the 70B model used a smaller cluster.

Post-training turns the base model into an assistant. Supervised fine-tuning (SFT) continues training on curated instruction and ideal-answer pairs, shifting the model from continuation to instruction following. The dataset is far smaller than pretraining data, typically tens of thousands to a million examples, and quality dominates: a small set of high-quality samples may outperform a large noisy set. A small amount of pretraining data is often mixed in to reduce catastrophic forgetting.

Preference optimization addresses a different gap: SFT teaches the form of an answer but not directly what a better answer is. RLHF collects human rankings of multiple responses, trains a reward model and then optimizes the policy with PPO; DPO removes the reward model and optimizes directly from preference data. This stage is commonly called alignment, with the goals of helpfulness, honesty and harmlessness. The InstructGPT result shows that a 1.3B model trained with RLHF can beat the original 175B GPT-3 in human evaluations.

\`\`\`
pretraining (self-supervised) → base model (continuation) → SFT (instruction following)
→ preference optimization RLHF/DPO (alignment) → deployment → online evaluation feedback
\`\`\`

## Four levers on inference performance

A decoder-only model generates token by token. It first prefills the entire input to produce the first output token, and every later token depends on the full history. Request latency therefore splits into two phases that are measured separately.

| Metric | Meaning | Role |
|---|---|---|
| TTFT | time from request to the first token | first-screen wait and streaming experience |
| TPOT | time per generated token | total wait for a long answer: roughly TTFT plus TPOT times output length |
| Throughput | requests or tokens processed per unit time | per-GPU capacity and cost per token |
| Latency | total time of one request | user experience and SLA |

Batching is the first lever. GPUs excel at parallel matrix operations, and combining requests into one batch computes them together, producing far more tokens per unit time than handling them one by one. A single request cannot fully utilize a GPU. Early static batching waited for a batch to fill; modern inference engines use continuous batching, releasing a slot as soon as any request finishes and admitting a new request without waiting for the whole batch. The vLLM paper reports that, under the same latency constraint, a system using PagedAttention and continuous batching achieved two to four times the throughput of inference systems of the time.

The KV cache is the second lever. When generating token N, the keys and values of the first N−1 tokens have already been computed, and caching them avoids recomputing the full history at every step. Without a cache, each generated token requires recomputing the whole prefix; per-step attention cost grows with the square of sequence length and cumulative cost reaches cubic scale, which makes long-text inference impractical. The price is that cache memory grows linearly with sequence length and dominates memory use in long-context scenarios; insufficient memory limits batch size and reduces throughput. vLLM's PagedAttention divides the cache into fixed-size blocks allocated on demand, borrowing the virtual-memory paging mechanism from operating systems, reducing fragmentation and waste to a low level, and allowing multiple requests to share a prefix cache. The design has become common in inference engines since 2023.

Quantisation is the third lever. Compressing weights from FP16 to INT8 or INT4 roughly halves or quarters memory use, allows a larger model on one card, reduces memory traffic and raises throughput. The cost is accuracy loss, which requires calibration data and evaluation. GPTQ and AWQ are common post-training quantization algorithms, while GGUF is a model file format used by tools such as llama.cpp that can carry several quantization types.

The fourth lever is speculative decoding: a small model drafts several tokens and a large model verifies multiple tokens at once. Prefix caching and tensor parallelism serve the same goals of lower latency and lower cost. These methods target different bottlenecks and need to be combined according to memory capacity, concurrency and quality requirements.

## The engineering layers of online serving

The first layer of serving is the gateway. Authentication identifies the caller through API keys, OAuth or gateway signatures, with per-team key isolation and permission tiers. Rate limiting caps QPS, concurrency or token quota to prevent one user from occupying the GPUs or creating an abnormal bill, returning 429 and queueing or degrading beyond the limit. Metering records input and output tokens to support billing, cost allocation and capacity planning.

The second layer is logging. Requests and responses must be recorded for troubleshooting, but they often contain personal data such as phone numbers, identity numbers and keys. Such data must be masked, hashed or dropped before storage to satisfy personal-information protection and GDPR requirements. Prompt logs are both a troubleshooting asset and a leak risk, because staff may place internal information in prompts; the logging system itself needs injection protection and access control.

The third layer is versioning. Each release should record weight files, inference configuration, evaluation results and release time to remain reproducible and traceable. A rollout typically passes through shadow mode, where old and new models run in parallel and the new model only logs output; then canary release on a small traffic share; then full traffic. If a metric degrades, blue-green deployment can switch back to the old version within a short time. Prompts and model versions are coupled and must be handled together during rollback.

The fourth layer is regression evaluation. Maintain an evaluation set covering core scenarios, including standard questions, safety cases, format compliance and domain tasks, and run it fully after a model change, prompt edit or parameter adjustment. A new model may improve some items and regress on others; without evaluation, the result of a launch is unpredictable. The evaluation set itself must grow with production errors to avoid overfitting to the set.

## Cost structure and the order of building

Training is a one-time large outlay, while inference cost accumulates with usage. After two or three years of operation, a high-concurrency consumer application usually spends more on inference than on training. Most teams should therefore not pretrain from scratch. A sensible order is to call an existing API to validate the effect, add retrieval and prompt engineering when capability is insufficient, consider fine-tuning an open model if gaps remain, and train a base model only in the few cases where compute, data and talent are all available.

Launch is not marked by the model running; it is marked by latency, throughput, cost per thousand tokens, availability and safety becoming measurable and monitorable indicators. Training, inference and serving share one set of weights but correspond to different resource structures and engineering objectives. Designing the three separately is what turns model capability into a stable product capability.
`;export{e as default};