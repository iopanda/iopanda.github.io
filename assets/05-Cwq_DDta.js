var e=`---
title: Recipe evolution for a course teaching assistant agent
date: 2026-09-04
category: ai-basics
summary: A course teaching assistant agent shows how supervised fine-tuning, preference optimization, and verifiable-reward stages share one recipe family, keeping data, templates, and delivery changes under configuration management.
tags: [framework, training, fine-tuning, axolotl]
keywords: [Axolotl, course teaching assistant, supervised fine-tuning, direct preference optimization, group relative policy optimization, recipe management]
draft: false
---

A course teaching assistant agent is often treated as a one-off experiment: collect a batch of course questions and answers, train a LoRA adapter, connect it to the course group, and finish. Once it enters daily use, changes arrive in sequence. Coverage extends to exam revision, the chat template changes with the semester, responses are reported as too blunt, the teaching office requires that exam answers not be given directly, and the dataset grows beyond what one GPU can hold. These changes rarely replace the method; they replace parts of the same system, and the people requesting them span instructors, teaching assistants, and operations staff.

Axolotl's value in this setting is not a new training method. It is the consolidation of those part changes into a family of recipes. The training objective, data fields, chat template, method, hardware scale, and delivery form may all change, while the configuration fields for each remain under one version history. This argument depends on the system evolving over time rather than shipping a single result.

## The evolution path

The recommended path has four stages. The first stage uses LoRA or QLoRA for supervised fine-tuning (SFT) so the model learns course question answering and the teaching-assistant tone. The second adds preference optimization through direct preference optimization (DPO) or odds-ratio preference optimization (ORPO). The third connects group relative policy optimization (GRPO) where rewards are verifiable. The fourth binds merging, inference, and serving to the same configuration family once behaviour stabilises.

The path is not strictly sequential. Without verifiable rewards, the third stage can be skipped. When the dataset grows, switching from LoRA to QLoRA or migrating toward full fine-tuning is a configuration-level adjustment. The essential property is that each switch edits the corresponding recipe field while the data pipeline and template remain intact.

## Data and templates in the supervised fine-tuning stage

The goal of the first stage is for the model to hold the teaching-assistant role and point to the chapter to read next instead of repeating a textbook definition. LoRA or QLoRA SFT is sufficient, and the configuration fits on one screen. The part most often skipped is the shape of the data. A teaching assistant's data is not a clean two-column question-answer table: some comes from the course forum, some from previous years' office-hours records, and some questions require the context of the textbook section they refer to. Cleaning and template alignment determine the reusable data foundation for every later stage.

Full fine-tuning is not the starting point because the object under validation at this stage is the data, not parameter capacity. Noisy data and an ambiguous template only become harder-to-explain behaviour when the model grows. Running the data pipeline through a cheap adapter, identifying which example categories fail, and then deciding whether to add capacity is the more reliable order. The same evaluation also supplies references for preference data and reward design later.

## Preference data and the appropriate tone

After SFT, a model can usually answer but lacks a sense of proportion: responses are verbose, the tone resembles customer support, and out-of-scope questions receive invented answers. Preference data addresses this directly. Axolotl's preference training turns the data into a DPO or ORPO recipe while keeping data and template unchanged. The DPO objective is

$$
\\mathcal{L}_{\\mathrm{DPO}}(\\theta)=-\\mathbb{E}_{(x,y_w,y_l)}\\left[\\log\\sigma\\left(\\beta\\log\\frac{\\pi_\\theta(y_w\\mid x)}{\\pi_{\\mathrm{ref}}(y_w\\mid x)}-\\beta\\log\\frac{\\pi_\\theta(y_l\\mid x)}{\\pi_{\\mathrm{ref}}(y_l\\mid x)}\\right)\\right]
$$

where $x$ is the prompt, $y_w$ and $y_l$ are the preferred and rejected responses, $\\pi_{\\mathrm{ref}}$ is the reference model, and $\\beta$ controls divergence from it. DPO requires holding a reference model during training. ORPO combines supervised fine-tuning and preference optimization in a single stage without a reference model, which can matter when memory is constrained.

Preference pairs usually come from daily operation: two answers to the same question where the teaching assistant chose one, a downvoted reply paired with a later rewrite, or wording edited by hand. Enough of these form a usable preference dataset. Evaluation deserves its own recipe as well: fix a set of questions and a scoring rule, then make the judging procedure executable. Only then do two versions have a comparable basis; training logs do not directly show whether a new version is better.

## Preconditions for verifiable rewards

GRPO requires rewards that can be determined automatically. Few parts of a course teaching assistant satisfy this condition, but some do: exercises with known answers, queries that only complete through a tool call, and answers that must cite a particular source. When reward functions compute the signal, the training loop receives sufficiently dense feedback.

If rewards require human graders, the route is not yet applicable. The reason is cost and throughput rather than model capability: human ratings are slow and expensive, and the volume needed for training cannot be accumulated. Recording that judgement in project documentation rules out an unsuitable route before investment. A fallback is also necessary. Once a reward-based version runs, the team must still be able to compare against the SFT version; if the two maintain separate data pipelines, the comparison loses meaning and the conclusion remains impressionistic.

## The recipe family as the deliverable

The most important output of a training round is not a single checkpoint but a set of executable configurations: the SFT recipe, the preference-training recipe, the evaluation recipe, and the recipes for merging, inference, and serving. Boundaries need not be drawn too finely: SFT and preference training can share one preprocessing pipeline, while merging and inference can reference the same base-model declaration. Excessive splitting raises maintenance cost; no splitting returns to a single oversized YAML file.

| Question | Conclusion |
|---|---|
| Why the course teaching assistant fits a configuration-driven route | the training system evolves over time, with stable variable types and frequently changing values |
| Axolotl's main value | collapsing evolution into a recipe family with comparable differences |
| The most important deliverable | a set of reusable, auditable configuration artefacts |

Whether a successor can reproduce the previous version from configuration alone says more about the system than its documentation does. If configuration reproduces the last release, the recipe family exists at the execution layer. If the answer still requires asking who ran it, the recipe family exists only in the documentation.

## Takeaways

- A course teaching assistant is a long-lived system; changes in data, templates, methods, hardware, and delivery belong in recipe fields.
- The supervised fine-tuning stage validates data and templates, and an adapter is the appropriate starting capacity.
- DPO relies on a reference model while ORPO merges preference optimization into one stage; preference pairs accumulate from daily operation.
- GRPO requires automatically verifiable rewards; evaluation recipes and a fallback comparison belong beside the training recipe.
- The deliverable is a recipe family rather than a checkpoint, and recipe granularity balances reuse against maintenance cost.
`;export{e as default};