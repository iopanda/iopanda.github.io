var e=`---
title: Kernel selection, graph optimization, and quantization in the TensorRT-LLM execution path
date: 2026-09-04
category: ai-basics
summary: In TensorRT-LLM quantization is part of the execution path, constraining kernel selection, graph optimization, and runtime scheduling for the target hardware.
tags: [framework, inference, serving, tensorrt-llm, quantization, kernels]
keywords: [quantization, kernel selection, graph optimization, pre-quantized checkpoint, speculative decoding]
draft: false
---

In TensorRT-LLM's quantization documentation, pre-quantized checkpoints and the NVIDIA TensorRT Model Optimizer export path appear before any discussion of compression ratios. The ordering reflects a design position: quantization is part of the execution path rather than a final size reduction performed before release. Most frameworks treat quantization as a post-training step; TensorRT-LLM treats the quantization format as execution semantics, because once the format is fixed, the available kernels, graph fusion, and runtime scheduling freedom are fixed with it.

## Quantization formats are tied to target hardware

The documentation describes three routes: loading a pre-quantized Hugging Face checkpoint, exporting one through NVIDIA TensorRT Model Optimizer, and selecting among formats supported by the target GPU architecture. The third point sets the scope of the discussion. A quantization format is not an intrinsic property of a model; it is a property of the model and target GPU pair. The same weights may have a matching kernel on one GPU generation and none on another. Format selection therefore asks whether an execution path can be realized on the intended hardware, not which compression ratio looks best. A wrong choice at this point removes the basis for later kernel tuning and graph optimization.

Quantization also cannot be appended as an arbitrary post-processing pass. It changes the shape of the weights, and that shape determines which kernels remain available, how the graph fuses, and how the runtime orders work. Pre-quantized checkpoints come first because they are the one entry point with an already settled weight shape: they load directly into the compilation flow without an extra conversion stage in the deployment chain.

## Kernel selection and graph optimization are coupled

TensorRT-LLM's performance depends on four conditions holding at once: kernel selection, graph-level optimization, the shape of the quantized weights, and runtime scheduling.

The four constrain each other. Fusion moves kernel boundaries. Quantized shapes limit which kernels are reachable. The scheduling policy determines whether those kernels can be kept continuously fed. Tuning one in isolation rarely pays off: driving a single operator to its minimum latency leaves the gaps around it in the graph unfilled. The performance target should therefore be the fit between the whole execution graph and the target hardware, not a replacement implementation for one operator. The first searches for a faster implementation; the second changes the order of execution, the fusion boundaries, and where intermediate results live. Graph optimizations are also properties of the compiled artifact and must be rebuilt when the model, the weights, or the GPU changes. This is why the toolchain tracks model variants and GPU generations rather than treating them as interchangeable inputs.

## What the high-level API exposes

The high-level LLM API offers a second entry point. Callers do not need to assemble an execution path through low-level interfaces; FP8, KV cache dtype, tensor parallel (TP) size, and speculative decoding can be specified directly.

The purpose of this layer is to turn switches that only kernel engineers understood into parameters a caller can select. The cost is equally clear: the parameters still require understanding. A poor dtype choice or an unreasonable TP split degrades performance, often without an obvious symptom and without any log message pointing to the decision.

## Locating the complexity

An evaluation can begin by listing the model, target GPU, quantization format, TP configuration, whether speculative decoding is enabled, and whether the deployment spans multiple nodes, then deciding whether the system's main complexity lies in the API layer or in the execution path.

That judgment is worth more than any single benchmark. When complexity is concentrated in the execution path, systematic optimization has room to pay off, and quantization and kernel tuning become investments with a return. When complexity sits in the API layer — request orchestration, multi-tenancy, quotas, and routing — fixing that layer first is usually cheaper than swapping kernels. The items in the list are not independent choices either. A format unsupported by the GPU generation invalidates the kernel plan. A TP size chosen for memory capacity rather than interconnect bandwidth leaves collective communication exposed on the critical path. Speculative decoding changes the compute graph during decoding and therefore interacts with the KV cache dtype.

## Key points

- Quantization format depends on the model and target GPU pair and should be settled before other optimizations.
- Kernel selection, graph optimization, quantized weight shape, and runtime scheduling constrain one another and must be evaluated together.
- The high-level API lowers the barrier to use, but wrong parameter choices still cause performance losses that are hard to diagnose.
- Optimization effort should match where the system's main complexity lies; when it sits in the platform layer, kernel tuning yields limited marginal benefit.
`;export{e as default};