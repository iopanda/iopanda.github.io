var e=`---
title: Inference baseline: prefill, decode, and KV cache
date: 2026-09-02
category: ai-basics
summary: A reproducible single-request baseline that separates prefill from decode, decomposes latency, and accounts for the memory cost of the KV cache.
tags: [model-inference, performance]
keywords: [inference serving, time to first token, prefill and decode, KV cache, performance baseline]
draft: false
---

A fluent answer from \`model.generate\` after fine-tuning proves that a model can complete one forward pass; it does not prove that the model is ready to serve. Real requests involve timing, concurrency and far longer inputs, and the same model may take seconds to return its first token. Without a reproducible record, the composition of that delay is unknown and later optimisation cannot be attributed to any single cause.

Training and inference differ in objective and cost structure. Training runs forward and backward passes over many samples, adjusting weights over minutes to days and measuring the result with loss and evaluation scores. Inference uses frozen weights, executes a single forward pass per request, and answers within tens of milliseconds to several seconds. The metrics shift accordingly: time to first token, generation speed, and stability under concurrency.

## Difference between training and inference

| Dimension | Training | Inference |
|---|---|---|
| Parameters | updated continuously | frozen |
| Compute | forward and backward | forward only |
| Time scale | minutes to days | milliseconds to seconds |
| Randomness | dropout and other regularisation | optional sampling only |
| Metrics | loss, evaluation scores | latency, throughput, memory |
| Question | whether the model has learned | how fast, how much concurrency |

Performance is a first-class property of an inference service, alongside correctness. Without a baseline, no optimisation can be attributed: after switching to a quantised model, moving to vLLM, or raising the concurrency level, an observed change may be the sum of several factors, and the pre-change numbers are needed to separate them.

A baseline derives its value from controlled variables. The prompt, system prompt, generation parameters such as \`do_sample=False\`, device and input length must stay fixed, leaving the object under test as the only variable. The record should also include the model ID and exact version, input and output token counts, total elapsed time, tokens per second, peak memory, machine and date, so that another reader can reproduce the measurement. Results go to \`reports/inference-baseline.md\`; every later experiment compares against the prompts and scripts in that file.

## Prefill and decode as two stages

A decoder-only model predicts one token per step, while a request usually carries hundreds or thousands of input tokens. Processing the input in parallel and then emitting tokens one at a time splits generation into two natural stages.

Prefill runs a forward pass over the whole prompt in parallel, produces a hidden state and attention keys and values for every position, and emits the first new token. The stage is dominated by matrix multiplications and is compute-bound. Its cost grows approximately linearly with input length at ordinary context sizes, although the attention term grows quadratically, so very long prompts pay a visibly higher marginal cost. Time to first token (TTFT) is determined mainly by this stage, which is why long documents and long prompts feel slow.

Decode appends the new token to the sequence, runs another forward pass and repeats until an end-of-sequence token appears or \`max_new_tokens\` is reached. Each step computes a single position but reads all weights and the cached history, so the read volume greatly exceeds the arithmetic; the stage is memory-bandwidth-bound. With a KV cache present, per-step time grows slowly with the generated length and depends mainly on memory bandwidth and cache size. It determines tokens per second.

| Aspect | Prefill | Decode |
|---|---|---|
| Work per step | the whole input in parallel | one new token |
| Bottleneck | compute | memory bandwidth |
| Metric determined | TTFT | tokens/s (TPOT) |
| Scaling with input | roughly linear | nearly flat with a KV cache |
| User experience | whether a response starts promptly | whether the answer flows |

A task that outputs 128 tokens spends almost all of its time in decode; a reply capped at 32 tokens gives prefill a much larger share. The baseline should measure both output lengths so that the two costs can be separated.

## Decomposing latency metrics

Users do not observe the loss function; they perceive five metrics.

| Metric | Meaning | Determined by | User experience |
|---|---|---|---|
| **TTFT** | request sent to first output token | prefill | whether a response starts promptly |
| **TPOT** | average time per output token (= 1 ÷ tokens/s) | decode | how long each word takes |
| **tokens/s** | output tokens per second | decode | whether the answer flows |
| **Total latency** | request start to the end of generation | prefill + decode | how long one task takes |
| **Peak memory** | upper bound on memory use | weights + KV cache + activations | how much input and concurrency fit |

The metrics are not independent. Total latency is approximately

$$
T_{\\text{total}} \\approx \\mathrm{TTFT} + (N_{\\text{out}} - 1)\\,\\mathrm{TPOT}
$$

where $N_{\\text{out}}$ is the number of output tokens and TPOT can be estimated as the reciprocal of tokens per second. Given the TTFT and tokens/s from a baseline, the cost of a task at any output length can be predicted, and after a change it becomes possible to tell whether the slowdown lies in prefill or decode.

TTFT and tokens per second describe the experience of a single user. How many concurrent users a system holds and what aggregate throughput it sustains are capacity questions. Single-request measurements must be accurate before system-level load testing can have a trustworthy reference. In practice, short-output tasks such as tagging are experienced mainly through TTFT, while long-form generation is experienced through tokens per second; only when both ends are slow is there a reason to investigate the two stages separately.

## Memory cost of the KV cache

At each decode step, attention compares the new token with every previous position. Recomputing historical keys and values every step makes the cost of step $n$ grow with $n$, so total generation cost degrades to $O(n^2)$ and generation slows as it proceeds. A KV cache stores the keys and values computed for each layer during prefill, appends only the new token's entries at each step, and reuses the rest. The per-step cost of decode is therefore largely decoupled from the length already generated.

The price is memory. The cache size is

$$
M_{\\text{KV}} = 2 \\cdot L \\cdot H_{\\text{kv}} \\cdot d_{\\text{head}} \\cdot b \\cdot N_{\\text{tok}}
$$

where $L$ is the number of layers, $H_{\\text{kv}}$ the number of KV heads, $d_{\\text{head}}$ the head dimension, $b$ the bytes per element, and $N_{\\text{tok}}$ the number of cached tokens. For Qwen2.5-0.5B, with 24 layers, 2 KV heads, head dimension 64 and BF16 at 2 bytes per element, each token requires $2 \\times 24 \\times 2 \\times 64 \\times 2$ bytes, or 12 KiB. An 8K context costs about 96 MiB of cache for one request, and a 32K context about 384 MiB. Long inputs and concurrency each multiply this budget, which is the most common source of out-of-memory (OOM) failures on serving hardware.

Grouped-query attention (GQA) lets several query heads share a small number of KV heads; the Qwen2.5 family keeps that number between 2 and 8 for this reason. Quantisation and vLLM's PagedAttention address the same cache budget from other directions. To observe the cache's benefit, change \`use_cache=True\` to \`False\` in the measurement script and rerun: tokens per second will fall progressively as the output grows, and the gap widens with length.

## A reproducible baseline measurement

In an environment where the model and tokenizer are already loaded, create \`finetune/src/measure_generate.py\`:

\`\`\`python
import time, torch
prompt = "请用三点解释什么是主键。"
ids = torch.tensor([tokenizer.apply_chat_template(
    [{"role":"user","content":prompt}], tokenize=True, add_generation_prompt=True)], device=device)
torch.manual_seed(42); start = time.perf_counter()
with torch.no_grad():
    output = model.generate(ids, max_new_tokens=128, do_sample=False, use_cache=True)
elapsed = time.perf_counter() - start
new_tokens = output.shape[1] - ids.shape[1]
print({"input_tokens": ids.shape[1], "new_tokens": new_tokens,
       "seconds": round(elapsed, 3), "tokens_per_second": round(new_tokens/elapsed, 2)})
\`\`\`

Run it four times, discard the first run if weight loading or warm-up skews it, and record the median of the remaining three runs in \`reports/inference-baseline.md\`. With an NVIDIA GPU, run \`nvidia-smi -l 1\` in another terminal to capture peak memory; on CPU, record RAM and leave the GPU memory field empty rather than inventing a figure.

Then repeat with 32 and 128 new tokens. At 32 tokens, prefill accounts for much of the elapsed time and the measurement mainly reflects TTFT; at 128, decode dominates and the resulting tokens per second represents sustained generation speed. A slow first run is usually weight loading or GPU warm-up and does not represent steady state. OOM failures usually stem from long contexts or concurrency inflating the KV cache, which the model file size alone cannot reveal. Both phenomena are diagnosable only through measurement records.

## Key points

- Inference and training have different computational structures; service quality is judged by TTFT, tokens/s, total latency and peak memory.
- Prefill determines TTFT and decode determines generation speed; their costs scale with input and output length respectively.
- The KV cache trades memory for reuse of historical keys and values, reducing repeated decode work from quadratic growth to a cost nearly linear in length.
- A baseline must fix the prompt, generation parameters and device, and record enough metadata for reproduction.
`;export{e as default};