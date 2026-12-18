var e=`---
title: Low-resource fine-tuning and evaluation for a course-assistant agent
date: 2026-09-04
category: ai-basics
summary: A course-assistant agent's main first-version barrier is training resources rather than method; a single-card pipeline covers SFT, template alignment, export and offline evaluation.
tags: [framework, training, fine-tuning, unsloth]
keywords: [course-assistant agent, LoRA fine-tuning, QLoRA, GGUF export, offline evaluation, chat template]
draft: false
---

A course-assistant agent's first usable version generally has to answer questions within the course scope, explain concepts using lecture material, and refuse content outside the syllabus. On the surface this looks like an agent-orchestration problem. In practice the main obstacle is getting a model to acquire the terminology, tone and knowledge boundary of one course. When a team is at the stage of producing a first working fine-tune and works under one GPU, a limited budget and a tight iteration window, Unsloth is a reasonable starting point.

The focus is getting that first version trained with minimal resources and exported quickly to local inference or a compatible API. A complete training platform, an alignment pipeline and experiment management are not first-version objectives.

## The minimal pipeline and its order

The pipeline compresses into four steps: supervised fine-tuning (SFT) with LoRA or QLoRA, fast iteration on a small dataset, export to GGUF, a local HTTP interface or Hugging Face artefacts, and validation with offline questions plus a small regression set.

The order has a rationale. SFT comes first because the immediate question is whether the model answers course questions and follows the course tone, not whether its answers match human preferences. Preference optimisation and direct preference optimisation become valuable later; while the model still fails on course questions, preference discussion has no observable basis.

Fast iteration on small data requires the cost of a run to be low enough that a data change is visible the same day. Teaching-assistant data comes from lecture notes, exercises and past instructor answers. It is small in volume but changes often: system-prompt wording, the question-answer layout, a new batch of wrong answers. If every edit triggers a full training run, data iteration cannot continue.

The three export targets serve three usage modes. GGUF runs behind local inference runtimes such as llama.cpp and Ollama, which suits trials on an instructor's machine. A local HTTP interface suits small internal demonstrations behind a chat UI. Hugging Face artefacts remain useful for further training and format conversion. A first version does not need all three, but it needs a declared primary target, because the export format constrains the chat template chosen during training.

## The resource threshold and the demonstration loop

Three difficulties recur in a first course-assistant version: insufficient training resources, a slow iteration cycle, and the need to move from data to a demonstrable model quickly.

All three occur before method selection. Whether the rank, learning rate or data mix was right becomes visible only after a run finishes; when resources are insufficient, the run never starts and the discussion stays on paper. A team can debate LoRA rank, learning rate and data mix in detail without ever completing a training run, and further debate will not resolve that state.

The demonstration loop is undervalued in a first version. A course assistant is not a research project; its value is established when an instructor can use it in a class. An imperfect model that can be demonstrated today is more useful than a stronger model that arrives later, because its feedback returns immediately to the data and templates.

The route's main saving is time. That time difference determines whether a team of a few people and no scheduling slack can sustain the project. If the first version cannot produce a demonstrable result within an acceptable period, the project usually loses the feedback loop that keeps it alive.

## Evaluation sets and template consistency

Offline questions check content: whether explanations are accurate, whether citations come from course material, and whether out-of-scope requests are refused. A human can review these, and the set need not be large; a few dozen samples usually expose obvious defects. The regression set checks for degradation: after a data revision, do questions previously answered correctly still pass? It need not cover every capability, but it must cover the parts already confirmed correct.

The two sets serve different purposes. Offline questions decide whether the current version can be demonstrated; the regression set decides whether the next version can safely replace it. Without the regression set, each iteration carries an unpredictable risk.

Template consistency sits next to evaluation. Role markers, separators and system prompts inserted during training must be reproduced at inference through the same chat template, including after export to another format. Course assistants are particularly exposed because system prompts usually carry course context and answering rules. A misplaced marker or altered prompt can make the model behave as if it were never fine-tuned.

## Migration conditions and layer relationships

The route has a finite lifetime. When several fine-tuning methods or several models coexist, when alignment work grows substantially, or when the team needs a unified training entry point, the single-GPU efficiency route moves from sufficient to constraining.

The problem changes; the route does not fail. The first version answers whether training can start; later versions answer how to keep many models and many runs consistent. At that point LLaMA-Factory or Axolotl can take over unified configuration and orchestration, and TRL can cover preference optimisation and reinforcement-learning-oriented training. TRL and Unsloth sit at different layers: Unsloth can remain underneath as an acceleration layer instead of being discarded as an obsolete route.

A migration signal appears in the team's arguments. When discussion shifts from whether a run will finish to which configuration produced a result and whether it can be reproduced, resource complexity has given way to system complexity.

## Key points

- The first version aims at a fast data-to-model loop, not a complete training system.
- SFT precedes preference optimisation; template consistency spans training, export and inference.
- Offline questions decide whether a version can be demonstrated; the regression set decides whether it can be replaced.
- When alignment or unified orchestration becomes the main need, add TRL, LLaMA-Factory or Axolotl and keep Unsloth as an acceleration layer.
`;export{e as default};