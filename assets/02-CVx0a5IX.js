var e=`---
title: "Axolotl's data protocol layer: type routing, chat templates and label masking"
date: 2026-09-04
category: ai-basics
summary: Data format, chat template, label masking and sample packing are written into Axolotl's YAML because they define the training protocol rather than preprocessing trivia.
tags: [framework, training, fine-tuning, axolotl, dataset, template, yaml]
keywords: [prompt strategy, chat template, label masking, sample packing, experiment management]
draft: false
---

Give the same customer-support conversations to two engineers for SFT and two different models often result. The difference is rarely in the hyperparameters. It lies in defaults that nobody recorded: whether the system prompt counted toward the loss, whether sample packing was on, whether the fields were read as \`input_output\` or as \`alpaca\`. Training finishes, the logs look healthy, and the gap between the two models cannot be attributed to a cause.

Axolotl's SFT documentation sets out the corresponding structure: the YAML config owns model, dataset, adapter and hyperparameters, and \`prompt_strategies\` connects each data format to the training pipeline. Data format, chat template, label masking and sample packing are therefore formal parts of the recipe rather than scattered preprocessing options.

## Routing semantics of the type field

\`AGENTS.md\` states that every value of \`type:\` maps to an implementation under \`src/axolotl/prompt_strategies/\`.

So \`type:\` is not a classification label for a dataset. It is the entry point for a set of behaviours: how the prompt is assembled, how tokenization cuts it, which positions label masking touches, and how fields such as \`chosen\`/\`rejected\`, chat messages and \`input\`/\`output\` are interpreted. The SFT doc lists common values including \`chat_template\`, \`alpaca\`, \`input_output\` and \`completion\`, which correspond to four different data contracts. Axolotl acknowledges that real data has several structures and then folds them into one training pipeline through prompt strategies.

This is also why the dataset section rarely reads like a list of paths. A path says where the data lives; \`type:\` says how the content is structured. Both are required before the pipeline can process anything sensibly.

## Template boundaries and label masking

The Qwen3 example documentation records a specific case: when the masking of assistant prompts is off by a few tokens, \`chat_template: qwen3\` has to be set explicitly in the YAML.

The warning exposes the role of the template. A template is not decorative string concatenation; it determines where message boundaries fall. When a boundary drifts, the masked positions drift with it, and what the model learns shifts from producing assistant replies to repeating user input. In a causal language model objective, masked positions typically receive a label of \`-100\` and are excluded from the cross-entropy loss, so a displaced mask changes the object the loss optimises. Because a template error can corrupt labels directly, the template belongs in the recipe rather than in assumptions about shared convention.

## Failure modes of a scattered protocol

Information that never reaches the YAML tends to land in four places: preprocessing code in a notebook, shell flags, a temporary patch to the tokenizer, and a script that exists on one machine only.

Once scattered, the failures appear in a fairly stable order. Training and inference use different templates, so offline evaluation drifts away from production. Some run turns packing on or masks the wrong span, and the metric moves without explanation. The same dataset is read in different formats by different people, and the definition of the baseline is lost. Writing the protocol into YAML places it where it can be reviewed and turns disagreements from a recollection of past settings into a check of specific lines.

## Recording the protocol in experiment management

Experiment management is commonly understood as recording learning rate, batch size and epoch count. Those parameters matter, but the layer that usually breaks reproducibility sits above them: which format the data used, which template was active, whether input tokens counted toward the loss, whether samples were packed.

Once fixed in the recipe, differences between runs become text that can be compared directly. Left scattered, no parameter table, however detailed, can support a reproduction. Reproducibility depends on whether this layer is written down explicitly. A visible protocol also gives review a concrete object: discussions concern named fields rather than participants' memory.

## A dataset card as a check

A practical check is to write a card for each dataset covering \`type:\`, the chat template in use, the value of \`train_on_inputs\`, the value of \`sample_packing\`, and the field mapping, then add one sentence on why these items constitute a training protocol rather than preprocessing detail.

A card that is hard to write usually means the protocol still resides in individual memory instead of being a team asset. Maintaining that card next to the training configuration makes it possible to verify quickly whether the protocol was updated when a data source or base model changed.
`;export{e as default};