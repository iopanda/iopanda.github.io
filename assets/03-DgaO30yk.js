var e=`---
title: "Method switching in Axolotl: config routing for LoRA, QLoRA and preference optimisation"
date: 2026-09-04
category: ai-basics
summary: LoRA, QLoRA, DPO and GRPO share one configuration namespace in Axolotl, so method evolution reduces to a recipe change rather than a rewrite.
tags: [framework, training, fine-tuning, axolotl, lora, qlora, dpo, grpo]
keywords: [config routing, preference optimisation, parameter-efficient fine-tuning, training orchestration, multi-backend training]
draft: false
---

Once SFT works, a team usually wants to try DPO. If the discussion ends with a decision to change frameworks, the next steps involve rebuilding the data pipeline, rewriting the launch script and realigning templates, while the core logic that actually differs from the previous plan is often only a few dozen lines. Axolotl is aimed at that migration cost. Its documentation covers full fine-tuning, LoRA and QLoRA alongside DPO, IPO, KTO, ORPO, GRPO, reward modelling and EBFT. It does not invent these methods; it orchestrates them inside one configuration system.

## Method coverage and the switching entry point

Axolotl treats training methods as routing targets in one configuration namespace. Switching methods requires no change of project structure, directory convention or data interpretation; one or a few keys in the config change. The differences between methods lie mainly in the loss function and in how samples are organised, not in the engineering skeleton, so the methods do not each need their own scaffolding.

## The method routing table

The method table in \`AGENTS.md\` specifies the switches:

| Method | How the config switches |
|---|---|
| SFT | the default, no extra switch |
| DPO | \`rl: dpo\` |
| IPO | \`rl: ipo\`, or \`rl: dpo\` with \`dpo_loss_type: ipo\` |
| KTO | \`rl: kto\` |
| ORPO | \`rl: orpo\` |
| GRPO | \`rl: grpo\` |
| EBFT | \`rl: ebft\` |

Config-level routing keeps the switching cost low: several methods become a handful of values in the config, most of them sharing the \`rl\` key, and DPO variants can select a loss form under the same key. The compression is a design judgement rather than a convenience. Method differences live in the objective and the organisation of samples, so the engineering frame can be shared.

## Non-linear project evolution

Real projects rarely proceed in a straight line. A common path starts with LoRA SFT to fix basic behaviour, moves to DPO on preference data to adjust tone and alignment, and then evaluates whether a method such as GRPO is worth trying. Along the way a model change may force a switch to QLoRA, a larger dataset may push the run to full fine-tuning, and limited GPU memory may require multiple nodes.

If every method change required rewriting the training entry point, the cost of experimenting would rise until experimentation stopped. The value of Axolotl is that a method change shows up as a recipe change: a new \`rl:\` key or a different value, while data, template and parallel strategy remain in place.

The difference is clearer in budget terms. Rewriting an entry point means revalidating the data pipeline, realigning templates and rechecking the parallel configuration, each needing a fresh run before anyone can claim it still works. Changing one key validates something narrower: whether the method helps on this data. The first spends engineering time and the second spends research time; mixing them lengthens the experiment cycle and weakens the judgement about whether the method itself works.

## Division of labour with PEFT and TRL

Looking at the stack, Axolotl builds on the Hugging Face ecosystem, PEFT and TRL. PEFT supplies the adapter machinery, so the LoRA and QLoRA adapters come from that library, while the block-wise quantisation used by QLoRA comes from bitsandbytes. TRL supplies the alignment trainers, so the DPO and GRPO family comes from there. Axolotl orchestrates these capabilities into a single config-driven workflow and fills in the surrounding pieces: data, templates, parallelism and export.

That position means it is rarely the strongest option at any single point, yet it stays stable across method generations. When upstream changes an implementation, the shape of the recipe need not change. Users only need to confirm that an existing config line is still accepted, without tracking internal changes to a trainer.

## Point tool versus orchestration layer

A framework that only runs LoRA is a point tool. It solves a clearly bounded problem and can be set aside once the task is done. When LoRA, QLoRA, DPO, GRPO and reward modelling all live in one configuration language, the framework starts answering how the training system should be organised: methods become replaceable parts, and the configuration becomes the object that is maintained.

A concrete check is to sketch an SFT → DPO → GRPO evolution path and write down the key config change at each step. If completing that path requires three refactors, the missing piece is not method support but orchestration.
`;export{e as default};