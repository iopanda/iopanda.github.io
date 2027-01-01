var e=`---
title: Config-driven training in Axolotl: the YAML recipe as a single anchor
date: 2026-09-04
category: ai-basics
summary: Axolotl expresses preprocessing, training, inference and export through one YAML recipe, treating the combination of training components as an explicit artifact.
tags: [framework, training, fine-tuning, axolotl, yaml, recipe]
keywords: [config-driven training, YAML recipe, training orchestration, declarative control plane, reproducibility]
draft: false
---

The growth of a training codebase usually happens outside the algorithm. A working LoRA script is often about twenty lines: load the model, attach an adapter, read a jsonl file, start training. Six months later the same repository holds several preprocessing scripts that splice data sources, patches to the tokenizer, a notebook differing from the main script by a few hyperparameters, and a launch command written for one multi-node run. At that point it is difficult to reconstruct which combination produced the experiment with the best metric.

Axolotl addresses this problem by making a single configuration the unit of definition. The project describes itself in \`AGENTS.md\` as a config-driven fine-tuning framework in which every training run is defined by one YAML file, and its README notes that the same YAML can carry a project through preprocessing, training, inference and export. The central problem is therefore not the implementation of a trainer. It is how model, data, template, adapter, parallel backend and export path are organised into a reusable recipe.

## One command family, one anchor

The subcommands accept the same config file:

\`\`\`bash
axolotl train config.yaml
axolotl preprocess config.yaml
axolotl inference config.yaml
axolotl merge-lora config.yaml
axolotl vllm-serve config.yaml
\`\`\`

Five actions, one \`config.yaml\`. That detail says more about the design than any list of supported methods. When training, export and inference keep separate scripts, the model path and template name have to be repeated in each of them. With the configuration as a shared anchor, the template, the split and the model path used during training are the same values read during export and inference, and no manual synchronisation step sits between the stages.

The opposite arrangement maintains one script per stage. The preprocessor, trainer and export tool each hold a copy of the settings. Most of the time the copies agree; the disagreement, when it appears, tends to surface shortly before delivery and is hard to locate from the logs alone.

## Where configuration complexity comes from

Early requirements are modest: one model, one dataset, one set of LoRA parameters. Complexity then accumulates on its own. One dataset becomes several mixed sources with different formats. A base-model replacement forces a change of chat template. The method moves from LoRA to QLoRA and full fine-tuning, and someone proposes DPO or GRPO. Scale requires FSDP, DeepSpeed or multiple nodes. Delivery splits into merge, quantisation and a serving path.

At this point the hard part is no longer any single algorithm; the papers and reference implementations are public. The hard part is keeping the combination stable. Axolotl promotes the combination problem to a first-class language and names it the recipe.

## The recipe as a governable artifact

The value of one YAML spanning the pipeline lies less in saving a few scripts and more in keeping the configuration context consistent. When the stages before and after training share one description, a team can reproduce an experiment. Export and inference no longer read separate parameters, which removes the class of accident in which training uses template A and serving uses template B.

The configuration can also be reviewed, reused, forked and compared like code. The difference between two experiments is a \`diff\` of two YAML files rather than a search through chat history. For the person writing code this means less glue; for the person owning the pipeline it turns the process into a governable artifact that can be handed over, reviewed, and understood six months later without its original author rerunning it.

## Position relative to adjacent frameworks

Sorting the commonly compared frameworks by the question each starts from makes the position clear:

| Framework | Primary concern | Relative position |
|---|---|---|
| LLaMA-Factory | a unified entry point for the training factory | also config-driven; the difference is a recipe spanning the whole pipeline |
| Unsloth | fast startup, memory and speed gains | complementary at the orchestration and reproducibility layer |
| PEFT | abstraction of parameter-efficient tuning | one component inside the recipe |
| TRL | organisation of alignment and post-training methods | its methods are folded into one configuration |

Axolotl is closer to a declarative control plane for training. It competes less on the speed of a single kernel or on being first to ship a new algorithm, and more on the form in which those capabilities are organised, reused and governed.

## When the approach pays off

If everyone on the team keeps local scripts, experiment notes live in notebooks, and changing methods requires rebuilding the entry point, config-driven training pays back quickly. If the task is a one-off single-GPU fine-tune that will not be reused, designing a recipe language for it is overhead.

A practical check is to list the five elements that change most often in the current training system — model, data, template, adapter, parallel backend and export path — and decide whether the gap is a missing capability or a missing reusable recipe language. If the conclusion points to the latter, the gap is not in any single part of the toolchain.
`;export{e as default};