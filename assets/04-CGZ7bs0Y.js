var e=`---
title: GPU memory constraints, distributed training, and the engineering boundary of a training factory
date: 2026-09-04
category: ai-basics
summary: A technical account of how GPU memory, distributed backends, evaluation, and export shape fine-tuning, and where the training factory ends and the training infrastructure begins.
tags: [framework, training, fine-tuning, llama-factory, deepspeed, fsdp, eval]
keywords: [GPU memory, DeepSpeed ZeRO, FSDP, QLoRA, gradient checkpointing, distributed training]
draft: false
---

A 7B model on a single GPU settles the order of work quickly: feasibility is decided by memory before discussion of the learning rate begins. Training frameworks lift capabilities that normally live in the training stack into configuration options, including distributed backends, low-bit fine-tuning methods, and evaluation procedures. The value of that organization, and its limits, can only be assessed against memory accounting, distributed communication, evaluation integration, and export format together.

The analysis below starts from the structure of memory use, then covers how a training factory consolidates infrastructure capabilities, how examples and evaluation define engineering boundaries, and how responsibility is divided between the factory and the infrastructure underneath it. The central conclusion is that resource constraints must be settled before hyperparameters, and that performance problems and organizational problems belong to different layers.

## Memory as the first feasibility constraint

The getting-started guidance is explicit: when memory is insufficient, switch to LoRA or QLoRA, reduce the batch size, enable gradient checkpointing, or use DeepSpeed ZeRO-2 and ZeRO-3. None of these measures is a hyperparameter adjustment. They answer three prior questions: whether a run can start, how large a model can be accommodated, and which family of fine-tuning method is appropriate. If memory does not fit, discussion of learning rate, data mixture, and epoch count has no premise.

The costs differ. A smaller batch size changes the noise level of gradient estimates; gradient checkpointing trades repeated forward computation for activation memory; LoRA and QLoRA change the range of trainable parameters and the storage precision of base weights; ZeRO changes how optimizer state, gradients, and parameters are sharded. These are distinct trade-offs rather than four interchangeable switches.

## The three components of memory use

Training memory is consumed by three components: model weights, optimizer states, and activations retained for the backward pass. An approximation expresses the total:

$$
M_{\\text{train}} \\approx M_{\\text{weights}} + M_{\\text{optimizer}} + M_{\\text{activations}}
$$

In full fine-tuning the first two terms grow linearly with parameter count, while activations grow with batch size, sequence length, and hidden dimension. LoRA freezes the base weights and trains low-rank adapters, so optimizer state covers only adapter parameters. QLoRA stores base weights in a low-bit format such as 4-bit NF4 and dequantizes them for computation, reducing the weight term further; LLaMA-Factory offers 2- to 8-bit QLoRA through AQLM, AWQ, GPTQ, LLM.int8, HQQ, and EETQ. ZeRO does not change total occupancy; it partitions optimizer state, gradients, and parameters across devices in stages, lowering the peak per device.

This explains why different teams report markedly different workable configurations for the same model: hardware specifications differ, the three terms are divided differently, and the best method changes accordingly. Recipes copied from another team tend to fail at exactly this layer first.

## From infrastructure capabilities to configuration options

The LLaMA-Factory README lists 16-bit full-tuning, freeze-tuning, LoRA, and 2- to 8-bit QLoRA, and integrates DeepSpeed, FSDP, and acceleration options such as FlashAttention-2, Unsloth, Liger Kernel, and RoPE scaling. The project does not reimplement these capabilities. It exposes them as options in one configuration language: full or LoRA, ZeRO-2 or ZeRO-3, one device or many. What is unified is the way choices are expressed, while the underlying implementations stay as they are.

The practical effect is that method selection and resource constraints appear in one configuration and one review. A common source of conflict is an algorithmic proposal based on a paper's full fine-tuning recipe being rejected by the engineering side on hardware grounds, followed by rounds of translation between vocabularies with no shared decision artifact. A training factory at least places that conversation on the same configuration.

## Examples, evaluation, and delivery shape

The examples directory covers LoRA, QLoRA, and full fine-tuning, but also DeepSpeed ZeRO-3, multi-node torchrun, Ray, FSDP with QLoRA, LoRA merging, and vLLM-based inference evaluation. It therefore serves as a list of engineering boundaries as well as recipes: available hardware determines which recipe applies, and the intended serving path determines the export format that training must plan for. Both judgments are often postponed until the run has finished.

Evaluation belongs to the same chain. The README records integration of the MMLU, C-Eval, and CMMLU benchmarks, which indicates that finishing a run is not the endpoint; weights have to return to a comparable benchmark before a version can be called an improvement. If the evaluation procedure is chosen after training, the result usually degrades into inspecting a handful of examples. Multi-node torchrun and Ray bring communication, scheduling, and retry into the recipe early; the experience gap between a working single-node script and stable multi-node training is larger than expected.

## Division of responsibility between factory and infrastructure

LLaMA-Factory does not replace DeepSpeed, FSDP, Transformers, or PEFT. The infrastructure layer performs execution and optimization; the factory layer organizes those capabilities into recipes that are selectable, composable, and reusable. With that boundary fixed, diagnosis stays aligned with the responsible layer: performance problems are investigated downward in the infrastructure, and organizational problems are resolved upward in the factory configuration.

Two misjudgments are worth avoiding. Expecting a different framework to fix a memory shortage treats a resource constraint as a tooling issue; expecting the factory layer to supply a parallel strategy better than DeepSpeed assigns infrastructure work to the wrong layer. The two belong to resource constraints and distributed implementation respectively, and neither is the factory's responsibility. The same boundary explains why frameworks with similar feature lists feel different in use: capability lists overlap, while the shape into which each framework organizes those capabilities does not.

Model scale further changes the engineering shape. The same answer, fine-tune with LoRA, may be a single-device question at 7B and a question about parallelism, sharding, communication, and export at 70B; the method name is unchanged, while the engineering structure has changed. At that scale communication can become the bottleneck before compute, and a slightly wrong sharding choice makes additional GPUs slower rather than faster.

Before a project starts, five columns should be fixed on a resource boundary card: hardware, training method, distributed backend, export target, and evaluation path. Once the five columns are filled, many arguments disappear because they originated from mixing different columns. The card also serves as a handover record, reducing repeated reasoning for later owners.

## Key points

- GPU memory is the feasibility boundary of a training system and precedes learning rate, data mixture, and epoch count.
- Memory use consists of weights, optimizer state, and activations; LoRA, QLoRA, and ZeRO act on different terms.
- LLaMA-Factory unifies the expression of training recipes while underlying implementations remain unchanged.
- Examples and integrated benchmarks define the engineering constraints among hardware, export, and validation.
- Performance problems belong downward to infrastructure; organizational problems belong upward to the factory, and misattribution leads to wasted investigation.
`;export{e as default};