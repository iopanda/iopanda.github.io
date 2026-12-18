var e=`---
title: Unified abstraction for an evolving training task family: SFT, DPO and multimodal
date: 2026-09-04
category: ai-basics
summary: How unified abstraction accommodates training tasks that evolve from SFT into preference optimization and multimodal work, and what it trades away.
tags: [framework, training, fine-tuning, llama-factory, sft, dpo, vlm]
keywords: [supervised fine-tuning, direct preference optimization, multimodal training, preference alignment, training task evolution]
draft: false
---

Project scoping usually limits the first phase to a single supervised fine-tuning (SFT) baseline that standardizes answer style. A few months later the requirements include a steadier tone, clearer boundaries, tool use and support for image input. The objective has not changed; the set of training tasks has evolved.

In framework selection, the number of supported methods is a surface metric. What matters more is whether a change in task shape requires replacing the entire implementation. This section examines LLaMA-Factory's unified abstraction for an evolving training task family, and the trade-off it makes between method depth and integration cost.

## The evolution of a training task family

Real projects rarely remain on a single task. SFT builds a baseline, preference learning improves quality, reward modeling and PPO may be inserted as intermediate steps, and once the model must process images, video or audio, multimodal training becomes necessary.

Each step has a clear purpose in isolation, yet together they point to several scaffolds. The team loses more than time: it loses consistency. The same question receives different answers in different scripts, a newcomer has to learn several data entry points and weight exits, and when personnel change, part of that knowledge leaves with the implementation.

The same accumulation happens on the data side. SFT data consists of question-answer pairs, preference data consists of paired comparisons, and multimodal data requires image paths and placeholders. Every format change requires adjustments to loading, templating and evaluation, three areas usually owned by different people.

## Coverage of the unified method entry

The README lists pre-training, supervised fine-tuning, reward modeling, PPO, DPO, KTO, ORPO, SimPO and multimodal tasks. Read as a feature list, these entries describe coverage. Read as a design question, they address how a team manages the temporal evolution of training tasks in one framework language.

The training objectives differ substantially. Pre-training continues optimization on raw corpora, SFT conveys format and domain knowledge through demonstrations, reward modeling learns a scoring function, and PPO, DPO, KTO, ORPO and SimPO convert preference signals into optimization objectives by different routes. Folding methods with such different objectives into one entry is not intended to simplify algorithms. It is intended to keep data, templates and export chains stable when the method changes.

## Interface changes introduced by multimodal training

Multimodal training is the most expensive step in the family. The change is not limited to model architecture: data must carry images, templates must reserve positions for them, and export paths and inference backends must accept multimodal input. These tasks belong to data engineering, template configuration and deployment respectively, and all of them land on the training framework entry.

The value of unified abstraction at this layer depends on interface stability. If image fields, placeholders and template rules are defined once in the data declaration, later SFT, preference optimization and multimodal tasks can reuse the same loading and export paths. If each extension introduces new scripts, experience from earlier versions is difficult to reuse.

## Division of labor with alignment-specialized frameworks

TRL concentrates on alignment tasks: SFT, DPO, PPO and reward modeling form its core scope, and implementation details of those methods receive fuller treatment. LLaMA-Factory occupies a different position. Alignment is one component of a training factory, and the emphasis is on a unified entry rather than the deepest implementation of a single alignment method.

The difference is both an advantage and a limit. Designing a clean DPO ablation or modifying loss details is more direct in a specialized framework. Holding SFT, preference optimization, multimodal training and multiple export targets in one project is where the unified entry earns its place. Both needs are real, and most teams encounter them in succession within one to two years.

## Benefits and cost of unified abstraction

The benefit appears in migration cost: when task shape changes, the framework does not change, and data declarations, templates and export paths carry over. Evaluation and export do not need to be rewritten per method. The cost is equally clear: more abstraction layers, single capabilities that may not reach the depth of a specialist framework, and details outside the framework's coverage that must be handled outside the abstraction or by modifying the framework.

This trade-off is hard to price early. During the first three months, with one SFT task, factory and library differ little. The difference appears in month six, when the third method and the second dataset arrive together.

The selection criterion is therefore not how many methods a framework supports today, but whether the task family will change shape within six months. If it will, the unified language is an investment in integration cost. If it will not, it is an unnecessary middle layer. The real question is whether the next requirement becomes a configuration change or a full migration.

## Key points

- Training tasks typically evolve from SFT into preference optimization and multimodal work during a project's lifetime.
- A unified entry keeps data declarations, templates and export paths stable when the method changes.
- Alignment-specialized frameworks go deeper on individual methods; a training factory trades depth for integration.
- The value of unification depends on anticipated task evolution, not on the current method count.
`;export{e as default};