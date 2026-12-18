var e=`---
title: Model quantization: number formats, error propagation, and deployment selection
date: 2026-09-02
category: ai-basics
summary: An account of why weight quantization works, how common numeric formats differ, how rounding error reaches the output, and how compatibility checks and task evaluation drive selection.
tags: [model-inference, quantization]
keywords: [quantization, post-training quantization, quantization-aware training, NF4, memory footprint]
draft: false
---

A 24 GB GPU is close to its limit when holding the full-precision weights of a 7B model, and switching to 4-bit leaves substantial headroom. Quantization is often understood as the switch that makes a model fit in memory, but fitting does not imply correct answers or faster execution. Lowering weight precision changes both the computation path and the output distribution, so its benefits and costs must be measured separately.

Neural network weights are continuous real numbers during training. Each gradient-descent update adds an arbitrary fractional value, so weights must represent continuous quantities and cannot be stored as plain integers. Floating-point numbers encode sign, exponent and mantissa, covering a wide dynamic range within a fixed number of bits; this is why floating point is the default for both training and inference. Inference executes forward passes only and needs no gradients, so weights do not require full precision. Model output is determined by the relative ranking of logits in the final layer, and a logit aggregates contributions from hundreds of millions of weights, so a small deviation in one weight rarely changes the ranking. Quantization exploits this property, compressing each weight from 32 bits to 16, 8 or even 4 bits in exchange for lower memory use and transfer volume.

## Conditions under which reduced precision works

Quantization trades precision for resources and addresses insufficient memory, limited bandwidth and large model files. It does not guarantee better accuracy, nor acceleration on arbitrary hardware. Its benefits fall into three areas: lower memory consumption, which allows larger models or longer contexts; smaller model files, which reduce download and distribution cost; and fewer weight reads, which can raise throughput when inference is limited by memory bandwidth.

Weight quantization does not change the parameter count and does not by itself change the default KV cache footprint. The cache size depends on the number of layers, KV heads, head dimension, sequence length and the data type of the cache itself. Compressing the cache further requires a dedicated KV cache quantization scheme, and weight quantization cannot be assumed to deliver that benefit automatically.

## Numeric formats and storage cost

| Format | Bits | Bytes per parameter | Layout (sign/exponent/mantissa) | Meaning and typical use |
|---|---|---|---|---|
| **FP32** | 32 bit | 4 B | 1/8/23 | single precision, training baseline and CPU default; about 2 GB for a 0.5B model |
| **FP16** | 16 bit | 2 B | 1/5/10 | half precision, narrow exponent range (maximum about 65504), common on consumer GPUs |
| **BF16** | 16 bit | 2 B | 1/8/7 | the same exponent range as FP32 with a coarser mantissa; stable in training without loss scaling |
| **INT8** | 8 bit | 1 B | integer levels plus scale | maps the float range onto 256 integer levels; GPUs often have INT8 acceleration units |
| **4-bit** | 4 bit | 0.5 B | 16 levels (NF4/FP4) | very low precision, normally dequantised before compute, lowest memory use |

The lower bound on weight storage is approximately

$$
M_{\\text{weights}} \\approx N_{\\text{params}} \\cdot b
$$

where $N_{\\text{params}}$ is the parameter count and $b$ is the number of bytes per parameter. Qwen2.5-0.5B has roughly 500 million parameters: about 2 GB at FP32, 1 GB at FP16/BF16, 0.5 GB at INT8 and 0.25 GB at 4-bit. This accounts for weights only. Actual consumption also includes the KV cache, activations and runtime overhead, and inferring the feasible context length from parameter count multiplied by bytes per parameter often fails on the first long input. FP8 is also an 8-bit format, but allocates its bits between exponent and mantissa, as in E4M3 and E5M2; it has native support on Hopper and later GPUs, with practical availability depending on framework and operator coverage.

INT8 and 4-bit are not truncated decimals. An integer format can represent only discrete levels, so quantization is a mapping: a scale is computed from the weight distribution (with a zero point where needed), continuous values are rounded to the nearest level, and the scale is reapplied at compute time. The placement of the levels matters. NF4 (normal float 4) places its 16 levels according to a normal distribution, which fits real weight distributions better than uniform spacing; QLoRA brought this scheme into mainstream quantized fine-tuning.

FP16 and BF16 both occupy 2 bytes, and the difference lies in how the bits are divided. FP16 assigns more bits to the mantissa and sacrifices exponent range, so small values underflow more easily; BF16 preserves the exponent range of FP32 with a coarser mantissa. BF16 is easier in training because it needs no loss scaling; FP16 has broader hardware support for inference acceleration.

## Error propagation and evaluation

Quantization introduces rounding error into each weight, and fewer levels mean larger errors. The error does not remain within a single layer: it propagates and accumulates through the forward pass, eventually causing a small drift in logits. When the drift does not change candidate rankings, output is identical to full precision; once a ranking flips, output diverges from that position and the divergence grows token by token during autoregressive generation.

A failed quantization rarely manifests as a model that cannot run at all. More commonly most answers remain unchanged while individual long sentences degrade, formats break, arithmetic produces wrong values, or garbled text appears probabilistically. Task tolerance for error varies considerably:

| Task type | Sensitivity | Reason |
|---|---|---|
| Chat, summarisation, style rewriting | low | many equivalent phrasings allow an occasional token deviation |
| JSON and format-constrained output | medium | structure depends on a few tokens, and one deviation invalidates the whole block |
| Mathematics, code, date arithmetic | high | exact token sequences matter, and a ranking flip produces an error |

The more a task depends on exact values, the higher the risk of low bit width; language-style tasks are generally more tolerant. Before choosing 4-bit, one should count how many of the evaluation questions fall into the high-sensitivity category. Evaluation discipline follows: comparing FP16 with 4-bit requires the same questions and the same generation parameters, including \`do_sample=False\`, otherwise differences may come from sampling randomness. Lower memory, successful loading and higher tokens per second do not prove that quantization succeeded; the criterion is whether task scores fall below a threshold set in advance.

## PTQ and QAT: timing and trade-offs

| Timing | Full name | Method | Advantage | Cost |
|---|---|---|---|---|
| **PTQ** | Post-Training Quantization | converts trained weights directly to low precision, optionally calibrating scales on a small sample | no training data or compute; quick | accuracy loss is hard to control and grows at lower bit width |
| **QAT** | Quantization-Aware Training | simulates quantization error in the forward pass during training or continued training so weights adapt | clearly better accuracy at low bit width | requires a training pipeline, data and compute |

Most deployed schemes are PTQ, with two common forms. Load-time quantization is represented by bitsandbytes: weights are stored at 4-bit and dequantised block by block to FP16 before computation, with no calibration data and low integration cost. Calibration-based quantization is represented by GPTQ and AWQ: GPTQ uses approximate second-order information estimated from calibration samples to quantize weights layer by layer and compensates error in the remaining weights; AWQ identifies important channels from activation magnitudes and searches per-channel scaling factors to protect them. Both rely on a small representative sample and suit product settings that require throughput and a deployable format.

QAT introduces quantization constraints during training: the forward pass uses simulated quantized weights while backpropagation follows continuous gradients or a straight-through estimator, so the model learns to compensate. It achieves the best low-bit accuracy but requires retraining, and is usually reserved for products with strict accuracy requirements that must be compressed to INT4 or INT8. QLoRA compresses the base weights to 4-bit during training as a parameter-efficient fine-tuning configuration, which serves a different purpose from inference-only quantization.

At 2-bit, each parameter occupies only 0.25 B and there are 4 levels. Quality degrades markedly under ordinary PTQ; dedicated quantization algorithms or QAT are usually required to remain usable. 4-bit is therefore a common compromise between memory and quality. If 4-bit quality is insufficient, the path is to try INT8 or a calibrated PTQ first, and QAT only afterwards.

## Hardware compatibility and deployment selection

A format accelerates computation only when the hardware supports it. FP16 tensor cores have been available since NVIDIA Volta (2017), INT8 since Turing (RTX 20 series), and BF16 since Ampere (A100, RTX 30 series). General-purpose GPUs have long lacked a native 4-bit compute path for mainstream inference frameworks; the Blackwell architecture introduces native FP4 support, though availability depends on hardware, framework and operator implementation. The bitsandbytes 4-bit path stores weights at low precision and dequantises to FP16 before computation, saving memory and memory traffic without making the arithmetic itself 4-bit. bitsandbytes provides CUDA, ROCm and CPU backends, and the practical availability and performance of 4-bit still depend on the backend and version.

Memory savings are universal; acceleration is not. Large-model inference is often limited by memory bandwidth, so smaller weights move faster and tokens per second may rise; on small models, dequantisation and scheduling overhead can exceed the benefit and reduce speed. CPUs generally lack low-bit acceleration units, and FP16 is not necessarily faster than FP32. The MPS backend on Apple Silicon supports FP16 reasonably well but offers limited low-bit support.

| Environment | Commonly available formats | Recommended practice |
|---|---|---|
| NVIDIA GPU (Volta and later) | FP16, INT8 | use FP16 as the baseline, then compare 4-bit |
| NVIDIA GPU (Ampere and later) | FP16, BF16, INT8 | a more mature ecosystem; try bitsandbytes 4-bit first |
| CPU only | FP32; INT8/4-bit run but slowly | record as not applicable and rely on the FP16/CPU baseline |
| Apple Silicon | FP16 available, limited low-bit support | skip 4-bit and state the reason in the report |

## Measurement, comparison, and failure attribution

Install the dependency and check CUDA availability first:

\`\`\`bash
pip install bitsandbytes
python -c "import torch; print(torch.cuda.is_available(), torch.cuda.get_device_name(0) if torch.cuda.is_available() else 'no CUDA')"
\`\`\`

Without CUDA, record "not applicable" and continue with the FP16/CPU baseline rather than ignoring errors. On a supported environment, create \`finetune/src/load_4bit.py\`:

\`\`\`python
import torch
from transformers import AutoModelForCausalLM, BitsAndBytesConfig
q = BitsAndBytesConfig(load_in_4bit=True, bnb_4bit_quant_type="nf4",
    bnb_4bit_compute_dtype=torch.float16)
model = AutoModelForCausalLM.from_pretrained("Qwen/Qwen2.5-0.5B-Instruct",
    quantization_config=q, device_map="auto")
print(model.get_memory_footprint())
\`\`\`

Run the original model and the 4-bit configuration on the same ten questions, recording memory use, TTFT, tokens per second and every output. When garbled text or a loading failure appears, retain the full error and the versions of torch, transformers and bitsandbytes; the step at which failure occurs is itself a compatibility finding.

| Symptom | Action | Cause |
|---|---|---|
| installing or importing bitsandbytes fails | check the CUDA version and installation source against the official documentation | dependency incompatible with driver or platform |
| loading succeeds but output is garbled or repetitive | keep the error and versions, compare against an INT8 or FP16 baseline | 4-bit error exceeds task tolerance |
| memory decreases while speed decreases | record and accept | dequantisation and scheduling overhead outweigh the gain on small models, while computation stays in FP16 |
| 4-bit will not run | record as not applicable, use FP16/CPU or a smaller model | the hardware or driver does not support the format |

Quantization is an engineering trade-off: compatibility checks establish the formats available on a given machine, and selection then uses three measurements — memory, speed and task score — collected on the same task with the same parameters. Failure to run 4-bit locally is a compatibility finding; a cloud GPU or a smaller model is an auditable alternative.
`;export{e as default};