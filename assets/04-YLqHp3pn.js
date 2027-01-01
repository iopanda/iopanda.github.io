var e=`---
title: PEFT memory savings, adapter artifacts, and weight merging boundaries
date: 2026-09-04
category: ai-basics
summary: A treatment of memory savings, adapter artifacts, weight merging, and multi-adapter switching as the post-training constraints of parameter-efficient fine-tuning.
tags: [framework, training, fine-tuning, peft, memory, merge, export]
keywords: [parameter-efficient fine-tuning, adapter artifacts, weight merging, multi-adapter switching, quantized base]
draft: false
---

The engineering value of parameter-efficient fine-tuning (PEFT) is not confined to reducing the number of trainable parameters. After training, an adapter must be stored, transferred, merged, or switched by task as a self-contained artifact, and those operations determine whether a scheme can enter production. Memory savings, file layout, weight merging, and multi-adapter scheduling form one set of constraints: they govern what remains possible after training, rather than how the loss falls during it.

Four claims organise this section. Memory savings change the set of experiments that can run; the adapter is a formal artifact rather than a by-product; merging trades switching flexibility for inference latency; multi-adapter deployment moves complexity from the model layer to the scheduling layer.

## Memory savings and training feasibility

The comparison table in the PEFT documentation states that LoRA substantially lowers GPU and CPU memory requirements on large models. The mechanism is that base weights remain resident, but gradients and optimizer states are no longer stored for base parameters. The saving depends on the trainable fraction, optimizer type, and gradient accumulation, not on a fixed proportion of model scale.

The operational significance is the expansion of the feasible set: configurations that triggered out-of-memory (OOM) errors become attemptable, and jobs that had to be split across several GPUs or run with a very small batch size can iterate on one device. For a project still screening approaches, feasibility usually outweighs efficiency. The claim has limits: sequence length, activation checkpointing, and base precision still dominate peak memory.

## Adapter artifacts and their composition

The quickstart documentation notes that a saved adapter usually consists of two small files, \`adapter_config.json\` and \`adapter_model.safetensors\`; older releases may use a \`.bin\` weight file. The configuration records the method, target modules, rank, scaling factor, and base reference, while the weight file stores only the added parameters. For low-rank adaptation (LoRA), the update to each adapted matrix is

$$
\\Delta W = BA,\\quad B\\in\\mathbb{R}^{d\\times r},\\ A\\in\\mathbb{R}^{r\\times k},\\ r\\ll\\min(d,k)
$$

with roughly $r(d+k)$ parameters. Absolute size grows with model scale and rank and ranges from several megabytes to several hundred megabytes; relative to the base it remains a tiny fraction. "Two files" describes the layout, whereas "only a few megabytes" does not follow from this scaling relation.

This layout supports five properties: storable, transferable, stackable, reusable, and switchable by task. They correspond to versioning alongside code, moving without copying the base, mounting several adapters on one base or combining them by weighted addition, avoiding retraining for nearby tasks, and serving several tasks from one process.

All five properties rely on the base staying fixed. An adapter is bound to the base's structure, dimensions, and target-module configuration; after a base change it generally cannot load, and a structurally compatible replacement still needs re-validation. The first decision is therefore to freeze the base version and configuration; choosing the method comes second.

## The trade-off in weight merging

Both the LoRA documentation and the \`PeftModel\` documentation state that an adapter can be merged into the base, folding the low-rank products into the original weights and removing the additional inference overhead. The cost is that the adapter no longer exists separately and per-task switching is lost. Merging buys latency and pays flexibility, and the relative value of the two varies by project stage.

The decision reduces to three questions: is runtime task switching required, is minimum inference latency required, and must method combinations be preserved. The three usually cannot hold together, so they must be ranked.

| Current constraint | More suitable choice |
|---|---|
| Online switching per tenant or scenario | Keep the adapter loaded separately |
| Single task, latency-sensitive | Merge into the base |
| Repeated horizontal comparison during experiments | Keep the adapter loaded separately |

Merging is also subject to implementation conditions. Support differs by method: prompt- or prefix-based methods have no weights to merge, and merging into a quantized base is typically restricted and requires dequantizable floating-point weights. Before making merging the default deployment route, the method, base precision, and inference engine must all be confirmed as supporting it.

## Quantization and the compatibility matrix

PEFT works with quantization. The capability separates two decisions that were previously coupled: the precision of the base and the parameterization of the method. When memory is tight, the base can use a 4-bit or 8-bit quantized version, while the adapter interface stays unchanged: it still saves as a small set of files and still switches through \`set_adapter\`. Training an adapter on a quantized base is the common form of QLoRA; what is saved is resident memory, and adapter semantics do not change.

The cost appears in the number of combinations. Base versions multiplied by adapter versions make the compatibility matrix grow quickly. Without metadata recording the quantization method, bit width, base revision, and target modules, it becomes impossible after a few months to tell which adapters were trained on a quantized base and which were trained at full precision and applied later. This is a bookkeeping problem, but it ends as load failures or silent quality drift. The restriction on merging into a quantized base amplifies the risk.

## Multi-adapter scheduling and artifact naming

The quickstart documentation supports attaching several adapters to one base and switching dynamically with \`set_adapter\`. For platform products, one base serving several tasks, switching by tenant or scenario, and avoiding model replication are more directly valuable than parameter efficiency. Replication costs storage, load time, and memory at once, while an extra adapter adds a few files and switching drops from restarting a service to one call.

The cost moves to the scheduling layer: the tenant-to-adapter mapping, rollback granularity, and compatibility verification are left to the caller. The library implements mounting and switching but says nothing about the consequences of a wrong switch. Teams that run many adapters smoothly tend to have the strictest configuration management.

Artifact naming therefore belongs to design. Names and metadata should carry the base model and revision, task identifier, data version, method, rank, and quantization settings; otherwise a directory of \`adapter_model.safetensors\` files is no better than no archive. Memory savings let a plan start; artifact management lets it ship.
`;export{e as default};