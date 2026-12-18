var e=`---
title: LLaMA-Factory, PEFT, TRL, Unsloth, and Axolotl: a comparison of abstraction layers
date: 2026-09-04
category: ai-basics
summary: The five projects operate at different abstraction layers; the comparison clarifies LLaMA-Factory's position as a unified training system and the conditions under which it applies.
tags: [framework, training, fine-tuning, llama-factory]
keywords: [LLaMA-Factory, PEFT, TRL, Unsloth, Axolotl, framework comparison]
draft: false
---

Adding a LoRA to a model first presents itself as a choice of library. Several projects support LoRA, run supervised fine-tuning, and ship a launch command, yet they are not answering the same question. Arranging PEFT, TRL, Unsloth, Axolotl, and LLaMA-Factory by abstraction layer distinguishes a method library, a workflow framework, an acceleration implementation, a recipe layer, and a training system, and prevents a union of features from hiding the difference in layers.

The same distinction determines how selection should be evaluated. Listing the features of all five projects yields a near-total overlap, because almost every capability maps to an implementation in each project. What actually needs comparison is whether a new base model, a new task, or a new export target changes a configuration file or the project structure.

## Five projects at different layers

A union of features does not explain differences in use. The five projects cover similar capabilities: parameter-efficient fine-tuning, preference data, distributed training, quantization, and export. Differences appear when change occurs, when a new model, task, or output must be added, and the question becomes whether the project structure has to be rebuilt. That has little to do with feature lists; it depends on which layer each project designed as its product.

By that criterion, PEFT supplies method implementations, TRL organizes alignment and post-training workflows, Unsloth optimizes training execution, Axolotl arranges reproducible training recipes, and LLaMA-Factory organizes the training system as a whole. The five have distinct roles; the overlap lies in the names of capabilities.

## PEFT and TRL: methods and workflows

PEFT is a library of parameter-efficient fine-tuning methods. It provides adapter implementations such as LoRA and DoRA, along with integration with transformers and accelerate; the training loop, data management, and export decisions remain with the user. Its design goal is composability: methods can be attached to any model and called by other frameworks. LLaMA-Factory also uses PEFT internally as its method implementation, so the two are upstream and downstream rather than alternatives.

TRL focuses on alignment and post-training workflows, providing trainers and related tools for supervised fine-tuning, reward modeling, PPO, and DPO, which suits research on alignment methods or the construction of an alignment pipeline. Its scope is centered on alignment training; it does not provide a unified entry point across models, tasks, and deployment. The common combination is TRL plus PEFT: PEFT implements the method, TRL organizes the alignment flow, and the user maintains the rest. This is flexible, and the maintenance cost shifts to the user accordingly.

## Unsloth and Axolotl: acceleration and recipes

Unsloth optimizes the training step itself. Custom kernels and implementations reduce memory use and raise training speed, so limited hardware can train larger models or longer sequences. Its boundary is training execution; it does not unify data formats or handle end-to-end export, although the resulting weights can be handed to other tools for export and inference.

Axolotl describes a training recipe in YAML, collecting data, model, hyperparameters, and distributed settings into one reproducible configuration file. It cares whether someone else can rerun the same recipe. Configuration and abstraction differ: configuration lets one codebase accept different parameters, while abstraction makes different problems follow one processing path. Axolotl leans toward the former, LLaMA-Factory toward the latter.

## The position of LLaMA-Factory

LLaMA-Factory describes itself as unified and efficient fine-tuning for more than a hundred large language models. Its unification has five dimensions: one entry point, since the same CLI, web UI, and API cover different tasks; one data layer, since differently formatted data mount through dataset_info; one template, shared by training and inference; one method surface, since pre-training, supervised fine-tuning, reward modeling, PPO, DPO, KTO, ORPO, and SimPO sit on the same chain; and one exit, since export, quantization, and inference services, including vLLM and SGLang backends, converge at the backend.

The cost of this organization is that no single capability is necessarily the best available: single-GPU speed depends on the acceleration library, and method depth depends on the supported range. In exchange, all capabilities share interfaces, terminology, and diagnostic paths. The project's design goal is to organize the training system as a factory rather than to pursue the limit of any single method.

## Comparison table and selection criteria

| Project | Primary abstraction | Problem it solves | What it does not cover |
|---|---|---|---|
| PEFT | Parameter-efficient methods | Adjusting model behavior with few parameters | Data, templates, export, deployment |
| TRL | Alignment and post-training workflow | Preference data to an aligned model | A unified entry point across models and tasks |
| Unsloth | Acceleration and memory optimization | Completing training on limited hardware | Organization of the training system |
| Axolotl | Recipe configuration | Reproducible training runs | An end-to-end multi-task entry point |
| LLaMA-Factory | The training system | One path across models, tasks, and outputs | Exceptional depth in any single method |

The conditions favoring a unified factory include several base models, several training tasks, several export targets, and a need for one entry point so the team trains in the same way. If one dataset must serve three tasks, or one evaluation must reach three endpoints, the factory layer starts to pay for itself.

The unfavorable cases are equally specific. When the only goal is adding a LoRA on top of an existing Hugging Face stack, PEFT is sufficient. When the research question is alignment methods themselves, TRL is more direct. When the bottleneck is single-GPU speed and memory, Unsloth addresses that bottleneck, while LLaMA-Factory addresses an organizational one. In practice these tools often coexist: LLaMA-Factory organizes training, PEFT implements the method, Unsloth kernels provide acceleration, and an Axolotl YAML is kept as a record of the recipe. Selection is not a matter of taking sides; it is a matter of confirming which layer owns which responsibility.

The selection question reduces to one judgment: what is missing, a capability or an organization. When a capability is missing, choose the most suitable implementation; when organization is missing, choose the training system that made organization itself the product.

## Key points

- The five projects differ by abstraction layer, and a union of features does not explain their differences.
- PEFT provides method implementations and TRL organizes alignment workflows; both are commonly combined with a training system.
- Unsloth optimizes training execution, while Axolotl optimizes recipe reproducibility.
- LLaMA-Factory is positioned as a training system, at the cost of not being the strongest in any single capability.
- Selection depends on whether the gap is a capability or an organization.
`;export{e as default};