var e=`---
title: Positioning PEFT within the training framework stack
date: 2026-09-04
category: ai-basics
summary: A layered account of PEFT as an abstraction for parameter-efficient adaptation rather than a training factory, a speed-up tool, or a recipe orchestrator, with selection boundaries and common misuses.
tags: [framework, training, fine-tuning, peft]
keywords: [parameter-efficient fine-tuning, training framework selection, adapter abstraction, alignment training, training orchestration]
draft: false
---

Framework selection often places four or five projects side by side and compares speed, memory use, and configuration simplicity. Such comparisons rarely converge, because the candidates do not occupy the same layer. Parameter-efficient fine-tuning (PEFT) is particularly easy to misread in this table: it does not deliver extreme speed optimisation, and it does not orchestrate an end-to-end run. It provides an abstraction for parameter-efficient adaptation.

The precise position is that PEFT is not a unified training factory, not an alignment-specific framework, not an extreme speed-up tool, and not a YAML recipe engine. It is primarily a parameter-efficient adaptation abstraction, unifying the call semantics and artifact interface of adaptation methods.

| Project | Problem it addresses first | Layer |
|---|---|---|
| Unsloth | resource barrier | efficiency layer |
| LLaMA-Factory | end-to-end pipeline | factory layer |
| TRL | alignment training tasks | task layer |
| Axolotl | training orchestration | orchestration layer |
| PEFT | method abstraction and unified adapter semantics | capability layer |

## Layered positioning and comparison dimensions

Comparison across layers requires four dimensions: resource consumption, process coverage, task objective, and method interface. Unsloth addresses the resource barrier first, answering whether training fits on a given machine and how fast it runs, through custom kernels and memory optimisation. LLaMA-Factory addresses process coverage, organising data, templates, training, and export into an end-to-end flow. TRL addresses task objectives, covering post-training tasks such as supervised fine-tuning, reward modelling, and preference optimisation. Axolotl addresses orchestration, describing training stages and components in configuration files. PEFT addresses the method interface, specifying how trainable parameters are attached, saved, and switched.

Ranking projects from different dimensions on a single cost-performance scale yields conclusions that vary with task type and cannot be reused. A sound procedure identifies which capability layer is missing, then compares implementations within it.

## Three objects unified by the semantics

The phrase method abstraction resolves into three concrete items.

Method invocation is uniform. LoRA, IA3, and AdaLoRA parameterise models differently: LoRA trains a product of low-rank matrices, IA3 trains scaling vectors applied to keys, values, and intermediate activations, and AdaLoRA adjusts the decomposition under a rank budget. To a caller, all three share the same attach, train-subset, and save operations; changing methods mainly edits a method name and hyperparameters in the configuration rather than rewriting the training script.

Artifact format is uniform. Adapters from different methods are saved as the same pair of configuration and weight files, and loading and named switching use the same interface. This property determines whether artifacts from different methods can enter one management pool and is worth more than method uniformity.

Switching semantics are uniform. Multiple adapters coexisting and switching on demand through \`set_adapter\` are decoupled from the method type, so callers do not implement a separate switching path per method.

Uniform semantics does not mean every downstream operation is equivalent. Loading, querying, and switching are unified, but merging depends on the method: prompt- or prefix-based methods have no matrices to merge into weights, merging for methods such as AdaLoRA generally requires conversion, and merging on a quantized base is restricted. Artifact isomorphism guarantees consistent storage and switching interfaces, not that merging, quantization, and inference optimisation paths are available for every method; validation responsibility remains split between the capability layer and the inference layer.

## Division of labour between Unsloth and PEFT

Unsloth addresses the resource barrier first, and its benefit is concentrated in memory footprint and training speed. For a team still resolving out-of-memory (OOM) errors, this requirement outranks interface design: method-level choices are meaningless while training cannot start.

PEFT addresses method abstraction and unified adapter semantics first, answering three questions: which parameters are modified, how the modification is stored, and how it attaches to another base. The two problems do not conflict and neither replaces the other: one lowers resource cost, the other establishes method conventions.

The difference appears in when problems surface. Resource problems appear immediately at training start, with direct feedback. Semantic problems tend to appear during maintenance, with delayed feedback: managing several adapters, performing rollbacks, and replacing the base reveal the missing conventions. The risks differ in nature, so evaluation cannot rest solely on single-run speed or memory figures.

## Interface relations across factory, task, and orchestration layers

LLaMA-Factory belongs to the factory layer. Its value is end-to-end coverage: data ingestion, template application, training launch, and result export follow an established path, and the user mainly supplies configuration. When a factory is chosen, the method layer sits behind the factory interface; convenience increases, but method selection and switching are constrained by factory support. Using PEFT directly keeps the method layer open, replaceable and experimentable, at the cost of implementing data wiring, configuration management, and evaluation.

TRL belongs to the task layer. It covers post-training tasks such as supervised fine-tuning, reward modelling, and preference optimisation, and those tasks themselves rely on parameter-efficient fine-tuning, so PEFT acts as the method layer they call. The relation is invocation rather than competition: invocation means one layer can be replaced alone, while competition means replacing one layer replaces the whole set.

Axolotl belongs to the orchestration layer. A training run is described as a recipe specifying objectives, stage order, and component combinations; PEFT is the method abstraction referenced by the recipe, which names the method type while PEFT handles implementation and adapter mounting. The orchestration layer cares about order and composition; the capability layer cares about semantics and interfaces. Confusing the two produces diagnostic difficulty when changing the method in a recipe leaves an adapter unable to load. Factory, task, and orchestration layers can all call PEFT, which indicates that it is not a replacement for those tools but a shared method layer.

## Entry points and common misuses

Four situations favour using PEFT directly. An existing, stable Hugging Face training stack needs parameter-efficient fine-tuning added, which minimises the change and keeps risk contained. The capability is needed without a factory's data and template machinery, in which case the exposed method layer can be configured directly. One base must manage multiple adapters switched by tenant, course, or version. Flexible method-layer experiments are required, including swapping methods, horizontal comparison, and ablations.

The common misuse is expecting PEFT to perform functions it explicitly does not cover: orchestrating a complete training run, speeding up training, or designing the objective of an alignment task all lead to disappointment. It supplies a capability layer, not a complete process.

A subtler misuse is treating low setup cost as a reason to abandon design. A unified interface guarantees consistent operations, not valid experiments. When the method is wrong, the data is uninspected, or evaluation is misaligned, unified semantics merely allows the errors to accumulate more neatly. Choosing a framework means choosing which layer the team owns; PEFT leaves the method layer to the user and returns responsibility for everything else to the user as well.
`;export{e as default};