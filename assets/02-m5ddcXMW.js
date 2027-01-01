var e=`---
title: "LoRA, IA3 and AdaLoRA: method differences and a shared abstraction"
date: 2026-09-04
category: ai-basics
summary: How LoRA, IA3 and AdaLoRA differ in delta shape and rank-budget allocation, and what PEFT's shared config and wrapper layer does and does not unify.
tags: [framework, training, fine-tuning, peft, lora, ia3, adalora]
keywords: [LoRA, IA3, AdaLoRA, rank budget, adapter]
draft: false
---

The unification of several methods matters more than a long method list. LoRA, IA3 and AdaLoRA optimise different objects, yet PEFT places them in one workflow: a config class describes the method, a model wrapper applies it, and an adapter artifact stores the result. Without that shared layer, a repository acquires three save-and-load schemes and three training entry points, and the cost of coexistence soon dominates the cost of selection. Method choice therefore includes the full lifecycle: who exports and loads the adapter, and whether switching methods requires rewriting training code.

## LoRA: low-rank deltas and mergeability

LoRA represents a weight update with low-rank matrices. For a weight matrix $W_0$ of shape $d\\times k$, the update is

$$
\\Delta W = BA,\\quad B\\in\\mathbb{R}^{d\\times r},\\ A\\in\\mathbb{R}^{r\\times k},\\ r\\ll\\min(d,k)
$$

The optimization target leaves $W_0$ untouched and updates only $B$ and $A$, so trainable parameters fall from $dk$ to $r(d+k)$. Before inference, $BA$ can be merged into the original weight; the merged model has the same computation graph as an ordinary model, and the adapter adds no inference branch. Training also stores fewer optimizer states and smaller checkpoints, which makes multiple task adapters on one base model a routine design.

Mergeability keeps LoRA usable at both ends of the lifecycle. Training saves the low-rank delta; deployment either merges it or keeps it as a separate adapter. A separate adapter supports routing and rollback per request, while merging suits fixed-task serving. Both forms share one method definition, and the deployment policy chooses between them.

## IA3: vector scaling

IA3 replaces the matrix delta with a small number of scaling vectors. It does not train a weight-update matrix; it learns element-wise scaling coefficients for keys, values and intermediate feed-forward activations. Its trainable parameter count is smaller than that of a typical LoRA configuration, which suits settings where adapter size and deployment footprint are the primary constraints. The cost is a narrower expressive space: scaling coefficients change the magnitude of existing representations but cannot compose new weight directions as low-rank updates do. Adaptation depends on whether task variation can be expressed by this channel-wise re-weighting; when a task needs more directional adjustment, IA3 offers less room to recover.

The comparison shows that PEFT does not treat low-rank matrices as the only paradigm. Methods act at different points in the computation graph: LoRA on weights, IA3 on activations, prompt tuning on inputs. Method selection is a decision about which computation needs to change with the task, not merely a comparison of parameter counts.

## AdaLoRA: rank as a budget

AdaLoRA treats rank as a budget that can be allocated during training. It generally parameterises the update in singular-value-decomposition form and adjusts module-wise ranks using importance scores: directions with high scores receive more budget, and those with low scores are pruned. In the PEFT implementation, training must call \`update_and_allocate\` at appropriate steps so that the allocation is refreshed and the parameters are consolidated at the end. Integrating AdaLoRA therefore goes beyond renaming a config class: the training loop needs a point at which the budget update runs, and a checkpoint must retain the corresponding rank state for resumption to preserve the allocation.

The significance of AdaLoRA is that the method includes a scheduling policy, not only a fixed delta shape. How the parameter budget evolves during training becomes part of the method definition, at the cost of extra training complexity. For projects whose priority is rapid experimentation, that complexity is usually not the first requirement.

## Shared abstraction and selection criteria

PEFT returns all three methods to one layer through config and wrapper. At the code level, changing methods means changing the config class, while the adapter artifact keeps a consistent directory layout, loading entry point and coexistence model. The scope of this unification has a clear boundary: it covers method description, model wrapping and adapter storage, but not the training loop, data pipeline or evaluation. Multiple adapters, per-request switching, rollback to a previous version, and evaluation scripts that load any method without branching all depend on this convention rather than on additional design.

Method comparison can use four dimensions: trainable parameter count, adaptation complexity, deployment footprint, and effort to integrate with the existing trainer. The first two determine how quickly a result is available; the last two determine delivery cost. LoRA is the default when no special constraint applies. IA3 is relevant when adapter size is a hard constraint. AdaLoRA is relevant when fine-grained budget allocation is worth the extra training-loop coordination. Determine the required delta shape first and the method name second; otherwise the selection record reduces to a list of adjectives.

## Key points

- LoRA updates weights with low-rank matrices, can merge back into the base model, and reduces optimizer and checkpoint overhead.
- IA3 uses activation scaling vectors; its artifact is smaller, but its expressive space is narrower.
- AdaLoRA makes dynamic rank allocation part of the method and requires a budget-update step in the training loop.
- PEFT's shared abstraction covers configuration, wrapping and artifacts, not training loops, data pipelines or evaluation.
`;export{e as default};