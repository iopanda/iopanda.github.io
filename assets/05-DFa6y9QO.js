var e=`---
title: A unified training chain for a course assistant agent: supervised fine-tuning, preference alignment, and multimodal expansion
date: 2026-09-04
category: ai-basics
summary: A course assistant accumulates requirements along one training chain; a unified entry point keeps data, templates, exports, and evaluation consistent across SFT, preference alignment, and multimodal stages.
tags: [framework, training, fine-tuning, llama-factory]
keywords: [LLaMA-Factory, course assistant, LoRA fine-tuning, preference alignment, multimodal training]
draft: false
---

The requirements of a course assistant agent usually accumulate along a single training chain. The initial version only answers course questions; later versions add tone and boundary constraints, timetable lookup, and interpretation of lecture screenshots. Every request is reasonable, and all of them demand consistency across data, templates, training recipes, and export chains. LLaMA-Factory serves here as a unified training entry point, so that new requirements appear mainly as configuration and recipe changes while the project structure stays stable.

The sections below describe the chain in three stages and then address the transition from a single training command to a training assembly line, the field layout of a recipe card, and the limits of that approach. The point of the chain is not a stronger model; it is keeping training, template, data, and export conventions stable as requirements grow, instead of rebuilding them at each stage.

## Stage one: supervised fine-tuning and interface conventions

The starting configuration should be minimal: sharegpt or alpaca data, LoRA or QLoRA to launch supervised fine-tuning, a fixed chat template, and an export to a chat interface or API for evaluation. This is the shortest recipe and the one whose weaknesses surface later. A common mistake is deciding the data format casually and inheriting whatever default template happens to be configured; when stage two arrives, preference data no longer matches the structure of earlier conversations. Two conventions should be fixed on day one: the data format and the template. Both are cheap to fix, and the risk is that nobody records them at the time, leaving later teams to infer them from scripts.

The step most often skipped is the evaluation set. Holding back a batch of real questions from training and running every version against the same set gives version comparisons a basis. Without it, judgments after stage two rest on human impressions. The set does not need to be large, but its fields and invocation should be fixed before the first training run; otherwise evaluation criteria drift between versions.

The template also matters at inference time. If the template used for training differs from the one used at deployment, model output can degrade around special tokens, and this is difficult to compensate for by adding training data. Treating the template as a project convention rather than a tunable parameter reduces that training-to-deployment gap.

## Stage two: preference data and consistency constraints

After some time in operation, real conversations accumulate alongside judgments about which answer is preferable. Two answers to the same question, one steadier and more careful about boundaries, form a preference pair. In LLaMA-Factory such data usually follow the sharegpt structure, with chosen and rejected fields paired; this is where fixing the template in stage one pays off, because preference pairs and supervised examples share one conversation structure and the template needs no redesign.

The difficulty with preference data is consistency. A single annotation principle, such as being more careful about boundaries, means different things to different annotators, and the trained model's tendency will oscillate between those definitions. A framework cannot eliminate annotation disagreement, but a shared template and a shared evaluation can expose it instead of letting it disperse into individual experiment notes. When DPO or ORPO alignment training is attached, the same template and export chain continue to be used, and only the recipe and dataset declaration change. The evaluation questions, export scripts, and template conventions from stage one are all retained.

This practice is often summarized as not switching stacks. The meaning is concrete: stage two does not re-decide what stage one already decided, and a new training objective is added through a new recipe rather than through a new project.

## Stage three: the multimodal upgrade path

When lecture screenshots and homework images must be handled, the recipe becomes multimodal. Data must carry image references, the template must reserve positions for images, and export and the inference backend must accept multimodal input. This stage has the widest impact, but if the first two stages shared one scaffold, it remains an upgrade rather than a rebuild. When supervised fine-tuning, preference alignment, and multimodal inference each have their own scripts, every upgrade repeats data cleaning, template alignment, and export validation, and the cost grows with the number of stages.

## Assembly line versus a single training command

Requirements in such a project change continuously: tasks are added, the base model is replaced, data formats expand, training methods are upgraded, and inference backends change. A single training command describes one snapshot and cannot cover that continuity. An assembly line means that changes occur only at the configuration and recipe layer: replacing the base model edits the model name and template, extending single-turn data to multi-turn edits the data declaration, and moving the export target from a chat interface to an API edits the export configuration. The project structure does not need to be rebuilt.

Without that organization, a team splits quickly into separate scripts for SFT, DPO, multimodal training, and export, each with its own data path and its own assumption about the default template. Months later, the training chain behind the production model becomes difficult to trace. The stages and delivery targets can be summarized as follows:

| Stage | Data shape | Main recipe | Delivery target |
|---|---|---|---|
| Baseline | sharegpt / alpaca | SFT with LoRA or QLoRA | chat or API |
| Quality | preference pairs (chosen / rejected) | DPO / ORPO | same evaluation and export |
| Capability | image plus text | multimodal recipe | multimodal inference service |

Not every project needs stage three. If the assistant only ever answers questions within a fixed course scope, one LoRA supervised fine-tuning run with a frozen template is sufficient, and an assembly line adds maintenance cost. The criterion is whether requirements keep changing, not what comparable projects do.

## The recipe card and its applicability

Writing the chain as a recipe card requires five columns: data format, template, training recipe, export target, and evaluation method. Once all five are filled, a newcomer can follow the card without reconstructing the history of discussion. The evaluation column is most often left empty, yet it determines whether later changes deserve to ship.

What the card constrains is the team's collaboration process. It requires that which template goes with this data and who receives these weights be answered in one place, instead of each person deciding privately in their own script. The usability of the course assistant ultimately depends on data quality and template discipline; its ability to keep improving depends on whether the chain was organized into a reusable structure.

## Key points

- Course assistant requirements accumulate along one training chain, and a unified entry point moves new requirements into the configuration layer.
- Stage one fixes the data format, template, and evaluation set, preserving a comparable baseline for later stages.
- Preference alignment reuses the supervised fine-tuning template and export chain; changes are limited to the recipe and the dataset declaration.
- The cost of multimodal expansion depends on whether the first two stages shared one scaffold.
- The five columns of the recipe card constrain team collaboration, and the evaluation column determines whether a change can be validated.
`;export{e as default};