var e=`---
title: Method abstraction and framework positioning in parameter-efficient fine-tuning
date: 2026-09-04
category: ai-basics
summary: A method-layer account of parameter-efficient fine-tuning: where trainable deltas sit, how PEFT divides work with training frameworks, and when the approach applies.
tags: [framework, training, fine-tuning, peft, lora]
keywords: [parameter-efficient fine-tuning, PEFT, adapter, trainable delta, model reuse]
draft: false
---

Parameter-efficient fine-tuning (PEFT) addresses a cost structure that full fine-tuning cannot sustain at the scale of current language models. When one base model serves customer support, summarisation and internal question answering, each task tends to keep a nearly complete copy of the weights. Training is only part of the expense; storage, distribution and deployment repeat it. The PEFT README defines the goal as training a small number of additional parameters to reduce compute and storage while staying close to full fine-tuning quality. Its quicktour sharpens the definition: PEFT adds trainable parameters at specific locations in an existing model. The primary question of the approach follows: without modifying the body of the base model, how can a minimal but sufficient trainable component be constructed for each task? That question is settled by a replaceable delta abstraction rather than by a trainer or a configuration format.

## Location and shape of the trainable delta

PEFT cannot be reduced to fewer trainable parameters. The differences between methods lie in the shape of the delta and its insertion point. The quicktour lists distinct forms: low-rank matrices modify the weight update, prompt parameters act on the input side, and activation scaling vectors scale intermediate activations. Their shared constraint is that the body of the base model remains unchanged and a small trainable structure is inserted at selected layers. This constraint brings the methods into one abstraction: the model body stays fixed, while task differences are expressed by a trainable delta attached at a chosen location.

The ratio of trainable parameters is therefore easy to misuse. A low ratio states that the delta is small; it does not state that the delta is placed where task-specific variation occurs. A delta in the wrong location returns the saved memory as quality loss, and that loss is often invisible in the training curve. Evaluation should consider what the delta acts on, whether weights, input embeddings or activations, and whether that object carries the variation the task needs.

## Scope of the method layer

The README states that PEFT integrates with Transformers, Diffusers and Accelerate. That statement fixes its position: it is a method abstraction embedded in an existing training system, and it does not cover the path from data loading to inference serving. Three components implement the abstraction: tuners provide the methods, configs describe methods and task types, and model wrappers apply a method to a model. Data pipelines, training loops, distributed execution and evaluation remain with the host stack.

Set against a unified training factory such as LLaMA-Factory, the difference is the question each answers. A factory organises the training pipeline; PEFT specifies how a method attaches to a model. The factory wraps data, training, evaluation and export; PEFT replaces selected model layers so that one training infrastructure can switch methods. Flexibility shifts integration responsibility to the user, who must connect model wrapping, parameter filtering and distributed configuration. Fewer parameters does not remove engineering complexity; it moves that complexity into integration code.

## Configuration and wrapper semantics

Two objects carry the core abstraction. A \`PeftConfig\` such as \`LoraConfig\`, \`IA3Config\` or \`AdaLoraConfig\` defines the method; \`get_peft_model(base_model, peft_config)\` wraps the model so that selected layers become adapter-aware. Responsibility is thus split into three parts: the method definition belongs to the config, the application belongs to the wrapper, and training is left to the Transformers Trainer, Accelerate or a custom loop. Changing methods usually means changing only the config class, without rewriting the training entry point or data pipeline.

Fields exposed in \`config.py\` include \`task_type\`, \`peft_type\`, \`base_model_name_or_path\` and \`inference_mode\`. They show that PEFT records more than a method name: the task family the adapter serves, the base model it depends on, how it is saved and loaded, and whether it operates in inference mode.

## Conditions and common misreadings

PEFT fits projects that already use Transformers or Accelerate, need to add LoRA, IA3 or prompt tuning to an existing stack, want to retain control of training code, and plan to maintain several task adapters on one base model. When the binding constraint is memory per device, throughput or distributed execution, the execution layer and model-parallel strategy should be examined first. When the requirement is a pipeline from data to export or a complete alignment workflow, a training factory or a task framework such as TRL is the appropriate component.

Several misreadings are worth separating. PEFT is not LoRA; LoRA is one of the methods it supports. Using PEFT does not remove the need for a training stack, because it assumes a host stack. Fewer parameters does not imply worse quality, since the documentation reports that several methods approach full fine-tuning. Integration freedom does not make a system simple; it redistributes complexity. What parameter-efficient fine-tuning actually provides is reuse: the base model stays fixed, an adapter becomes a small artifact that can be saved, transferred and switched, and multiple tasks share one set of weights.
`;export{e as default};