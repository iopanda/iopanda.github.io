var e=`---
title: Designing a PEFT adapter layer for a course assistant agent
date: 2026-09-04
category: ai-basics
summary: A case design for adding attachable, switchable, and rollback-capable adapters to a course assistant whose base model and training stack are already fixed, with accompanying artifact and evaluation discipline.
tags: [framework, training, fine-tuning, peft]
keywords: [parameter-efficient fine-tuning, LoRA, IA3, AdaLoRA, adapter management]
draft: false
---

A course assistant has run for one semester with a fixed base model, working supervised fine-tuning (SFT) scripts, data in a fixed repository format, and an evaluation procedure that is crude but is executed every time. Requirements change for the next term: three courses need distinct tone and knowledge emphasis, and rollback to a previous version must become a routine, supported operation. The instinctive response is to rebuild the training pipeline. A systematic review shows that what is missing is a layer that can be attached, switched, and detached.

The conclusion is that, given a settled base and an available training stack, parameter-efficient fine-tuning (PEFT) supplies multi-version adapter capability with minimal intrusion. Whether that benefit materialises depends on restrained method selection, an artifact strategy fixed before the first run, and an evaluation discipline that keeps the base unchanged.

## Applicability and the capability-layer position

A course assistant generally satisfies four conditions at once, and PEFT is shaped around exactly those four.

The base model is already fixed, which matters most. An adapter is bound to the base's structure, dimensions, and target-module configuration; after a base change, old adapters generally cannot load, and a structurally compatible replacement still needs re-validation. Some teams train adapters first and settle the base later, then redo the work. The base name, revision, and precision configuration should be fixed at project start and written into artifact metadata.

A training stack already exists, so integration trains fewer parameters inside the existing loop rather than adopting another framework. The scope of change decides whether the work ships in a week and whether risk stays contained. A new framework drags along changes to data loading, distributed strategy, optimizer settings, and logging, none of which serves the adaptation goal.

The required capability is parameter-efficient fine-tuning, not a complete training factory. A factory must solve data ingestion, chat templates, job scheduling, result export, and model registration; this case needs only to point the base toward course language while training very few parameters. Expanding the capability scope raises delivery time and maintenance cost together.

Several adapters may be retained by task or version, which makes the artifact strategy part of the initial design. Naming, storage location, and metadata fields cannot wait until the fifth adapter exists, or earlier versions become untraceable.

With those conditions stacked, the case is an incremental change to a capability layer rather than a rebuild: the base, training stack, and evaluation process remain, and what is added is one abstraction and a set of artifact conventions.

## Method choice: default and two exceptions

The recommended starting point is LoRA. It satisfies the two most basic requirements of a course assistant — it trains, and it saves a small artifact — and choosing it needs no elaborate justification. A default value exists to skip an unnecessary debate and move to experiments. LoRA parameterises the weight update as a product of low-rank matrices, keeps the base frozen while training few added parameters, and requires rank, scaling, and target modules to be fixed in the artifact configuration.

The first exception is IA3 when pushing for a smaller adapter. IA3 learns scaling vectors applied to keys, values, and intermediate activations, usually yielding fewer parameters than a LoRA configuration of comparable scope and introducing no additional low-rank matrix multiplication. The precondition is that adapter size is an actual pain point. If current adapter size is absent from the problem list, switching to IA3 merely moves to another method track and requires fresh tuning experience. Before switching, the target size limit should be stated; if it cannot be stated, switching is premature.

The second exception is AdaLoRA when the goal is to study parameter-budget allocation. It estimates importance through singular value decomposition and redistributes rank across matrices, which suits experiments on how budget is distributed. The operative word is study. Adopting it as the default production option usually reflects an article recommendation rather than a specific problem. Production selection should rest on evaluation results and maintenance cost.

## Three stages of artifact strategy

Training, evaluation, and serving impose different requirements on an adapter, and considering them together tends to produce conflicting decisions.

During training, the single task is to persist the adapter as a product rather than leaving it in GPU memory. Paths and names should expose the base, task, and data version, and carry the method, rank, target modules, quantization settings, and training hyperparameters. Writing these fields at training time is cheap; backfilling them later is expensive and error-prone.

During evaluation, the task is horizontal comparison, and the most valuable property is that the base stays fixed: with the same test set and only the adapter swapped, the difference is attributable to the adaptation method. Changing the base mid-evaluation makes method gain indistinguishable from base gain. Comparison should also avoid changing two variables at once: swapping the method while adjusting the learning rate and data mix produces a new training run, not evidence for comparison. Once several adapters exist, this discipline matters more than any trick; since the artifacts are switchable, switching should be the only independent variable.

At serving time there are two routes. Loading the adapter separately preserves switching and suits many courses and versions coexisting. Merging into the base removes the low-rank matrix overhead and suits a single course going live under tight latency constraints. The route follows product shape and latency requirement. Merging also requires method support and execution on floating-point weights; merging on a quantized base is typically restricted and needs validation before deployment.

## Preconditions and unsuitable situations

When the base is still moving, PEFT yields limited benefit. If the assistant may change models next term, every adapter trained now is temporary. The priority is to settle the base, or wrap it in a replaceable interface with a compatibility verification process, rather than accumulate adapters.

A training stack that has not stabilised also calls for a pause. If a single SFT run cannot be completed reliably, adding PEFT amplifies instability: fewer trainable parameters do not mean fewer problems, only problems that are harder to localise. The correct order is to establish a reproducible SFT baseline, then introduce parameter-efficient adaptation on that same baseline.

Multiple coexisting adapters also introduce scheduling-layer complexity: tenant mapping, rollback granularity, and compatibility verification. Without that configuration management, adding adapters makes rollback unpredictable. Data authorisation and content review likewise need to be recorded at the artifact level, because they determine which courses may use a given adapter.

## Adaptation card and delivery checks

A one-page adaptation card forces ambiguities into the open. If the card cannot be completed, the plan is unfinished rather than the document being badly formatted.

| Item | Content to specify |
|---|---|
| Base | Model name and revision, precision configuration, quantization status |
| Method | LoRA by default; conditions for IA3 and AdaLoRA |
| Artifacts | Storage location and naming that expose base, task, and data version |
| Evaluation | Fixed test set and base, swapping only the adapter |
| Serving | Separate loading or merging, decided per course and latency requirement |
| Rollback | Concrete steps and verification for returning to the previous adapter |

The main risk in projects such as a course assistant is rarely the inability to train a useful model; it is producing several versions and being unable to state their provenance and scope. PEFT supplies the least invasive integration path, and artifact management determines whether that path can operate continuously.
`;export{e as default};