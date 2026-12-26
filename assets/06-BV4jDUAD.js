var e=`---
title: TRL's position in the division of labour among training frameworks
date: 2026-09-04
category: ai-basics
summary: Comparing TRL with PEFT, LLaMA-Factory, Unsloth and Axolotl by layer shows that TRL supplies the alignment task layer rather than the training factory, efficiency layer or config orchestrator.
tags: [framework, training, fine-tuning, trl]
keywords: [TRL, parameter-efficient fine-tuning, post-training alignment, framework selection, training orchestration]
draft: false
---

Framework selection discussions often list TRL, PEFT, LLaMA-Factory, Unsloth and Axolotl as candidates for the same slot. That framing hides a difference in responsibility: the five tools address different stages of a training pipeline, and their relationship is closer to composition than to substitution. Separated by layer, PEFT supplies parameter-efficient modification, LLaMA-Factory supplies a unified entry point, Unsloth supplies memory and speed optimisation, Axolotl supplies reproducible recipe orchestration, and TRL supplies post-training objectives and their algorithm implementations.

TRL's identity needs stating first. It is an alignment and post-training framework that expresses "which answer is preferred" as a training objective through a set of trainers. It does not implement LoRA or other parameter-efficient methods, does not provide memory-level kernel optimisation, and does not turn a complete training run into a reproducible configuration. It also ships an SFTTrainer, so post-training here covers supervised fine-tuning alongside preference optimisation, reward modelling and reinforcement learning.

## The layered relationship with PEFT

PEFT is the capability layer for parameter-efficient fine-tuning. It provides LoRA, AdaLoRA, IA3, prefix and prompt tuning, and answers how a large model can be modified by training few parameters. It does not define the optimisation objective or decide which behaviour is being trained; it supplies pluggable parameter modifications.

TRL is the task layer that consumes those capabilities. A DPO, PPO or GRPO run usually carries a PEFT configuration underneath, for example adapter settings passed through \`peft_config\`, while TRL concerns itself with how preference pairs are constructed, how the reference model is set, how the KL coefficient is chosen, and how rollouts are collected and filtered. The division shows up during debugging: an adapter attached in the wrong place, or abnormal weights after merging, belongs to the PEFT layer; malformed preference data, or a reference model that does not match the policy initialisation, belongs to the TRL layer.

## Training factory, efficiency layer and config orchestrator

LLaMA-Factory is closer to a unified training factory: dataset definitions, chat templates, training entry points and model export converge into one set of configurations and one interface, covering SFT and several alignment methods. Its advantage is reduced script work; when the goal is to get SFT or another fine-tuning flow running with one command, the factory lowers startup cost. TRL does not pursue that breadth of coverage; it specialises in defining objectives for preference, reward and policy optimisation.

Unsloth addresses resource efficiency and the barrier to entry first: whether a given memory budget can run the job at all, and how fast. It provides kernel optimisations and low-precision support and covers parts of the reinforcement-learning workflow, and it is often stacked with TRL: one lowers memory use and raises throughput, the other defines the objective and algorithm for the round.

Axolotl is closer to a recipe orchestrator: a YAML configuration describes datasets, model, trainer and hyperparameters, making runs reproducible, versionable and easy to sweep. TRL supplies the collection of alignment methods and the trainer system; the choice of training objective, the treatment of preference data and the implementation of reward functions live at that layer.

## Selection criteria

The signals for TRL are specific. The project is already in preference, reward or RLHF territory. It needs systematic DPO, reward modelling, PPO or GRPO. It needs the behavioural goals of post-training written as formal training objectives rather than left to prompts and a few examples.

The signals against are equally specific: only ordinary instruction tuning is required; the main bottleneck is single-GPU resources or an inconsistent training entry point; only adapter capability is needed. In those cases TRL mostly adds a layer of complexity. The tools are not mutually exclusive either. A common combination uses LLaMA-Factory for SFT and data preparation, then TRL for DPO or GRPO, with PEFT and Unsloth controlling parameter count and memory use.

## Writing the architecture note and common misuse

An architecture note explains a choice well when it describes the class of problem rather than ranking tools. For example: SFT covers format and baseline competence; the quality differences in this system appear as pairs of acceptable answers, so DPO is introduced as the preference optimisation layer; reward modelling and GRPO wait until the scoring standard is stable. That note does not claim TRL beats anything; it delimits the problem TRL solves.

The most common misuse is running TRL once as a "more advanced SFT" and judging its effect from that run. TRL's preference objective optimises relative preference among feasible answers, not surface similarity; training data, reference models and evaluation must all be constructed around a comparative structure, or the change only touches the surface of the probability distribution.

## Key points

- The five tools occupy different layers of the training pipeline; selection should separate responsibilities before comparing implementations.
- PEFT provides parameter modification and TRL defines alignment tasks and objectives; the two are commonly combined.
- LLaMA-Factory lowers the cost of a unified entry point, Unsloth lowers resource cost, and Axolotl provides reproducible orchestration.
- TRL applies to preference, reward and policy optimisation; returns are limited when only instruction tuning is needed.
- An architecture note should argue from problem class, and TRL's preference objective requires data and evaluation with the same comparative structure.
`;export{e as default};