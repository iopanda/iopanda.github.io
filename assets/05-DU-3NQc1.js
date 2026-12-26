var e=`---
title: Post-training alignment for a course assistant: stages, preference dimensions and evaluation
date: 2026-09-04
category: ai-basics
summary: When a course assistant must answer within boundaries rather than merely answer, preference pairs, staged training and paired evaluation become the design core.
tags: [framework, training, fine-tuning, trl]
keywords: [post-training alignment, preference pairs, direct preference optimization, refusal behaviour, preference annotation guide]
draft: false
---

After supervised fine-tuning on course question answering, a course assistant faces a different class of requirement: refuse out-of-scope requests consistently, cite course rules the same way each time, state uncertainty rather than inventing it, never fabricate the provenance of a homework answer, and keep the voice of a teaching assistant rather than a support script. None of these requirements lives on the knowledge axis. They live in the choice between several equally acceptable responses. That is the territory of post-training alignment, and it is the territory the TRL trainer family covers.

Framing the problem as a move from answering to answering within boundaries changes the form of the training data, the order of training stages, and the construction of evaluation. The sections below treat the shift in objective, the staged path, the preference dimensions, the expressive limit of SFT, and the design of preference-based evaluation.

## From knowledge answering to preference constraints

Supervised fine-tuning (SFT) optimises the conditional probability of the target response tokens given a prompt. It establishes whether the model can answer in the expected format and voice. When several answers to the same question are defensible and the difference lies in rule fidelity, honesty, sourcing or boundary handling, the quality signal becomes comparative: a judgement between two responses to the same prompt. Preference optimisation changes the objective accordingly, raising the probability of the chosen response relative to the rejected one and expressing "better" through offline data. This stage needs neither a reward model nor online rollouts.

## A staged path

A sound route has three stages, and it does not begin with reinforcement learning. SFT comes first, establishing course question answering, rule explanation and the assistant's voice. It is the floor under everything else: with a weak base, DPO only redistributes probability between two poor answers and cannot learn the quality difference. DPO follows, using chosen/rejected pairs to encode preference at low engineering cost, without sampling or a reward scorer; for this kind of project it usually returns the most per unit of effort. A reward model and GRPO or PPO come last, once the preference standard is stable.

The ordering constraint follows from what a reward model learns. A reward model internalises the preference encoded in its annotations; if the standard is not yet settled, the scorer fixes noise in place. Standard before scorer is the governing rule of this path. Training a reward model first and writing the standard afterwards usually forces a retrain.

## Five preference dimensions

The assistant has few preference dimensions, but each needs a decidable annotation criterion.

Fidelity to course rules. Answer as the rule is written. Where a course convention conflicts with general knowledge, the course rule takes precedence even if general knowledge is factually correct; the answer states the rule and its scope rather than silently substituting general knowledge.

Honesty under uncertainty. When the answer cannot be determined, say so and, if useful, offer a verifiable line of reasoning. A confident wrong conclusion is not acceptable.

No fabricated provenance. Citations must trace back to course materials; when no source exists, the answer states that. This dimension breaks first, because language models are good at generating well-formed citations.

Stable refusal of out-of-scope requests. Refusals use one consistent standard and remain polite; the judgement for a class of request does not vary by turn.

A single assistant voice. The assistant keeps the same expressive identity across topics and does not switch into support or small-talk register.

## Why SFT cannot express this

Each SFT example is a single positive, and its loss supervises the tokens of that response. The information carried by the example is that this answer is acceptable. Preference is comparative: the decisive information is that between A and B, both defensible, A is preferred. A single positive has nowhere to store that comparison. The first project artefact should therefore be a chosen/rejected annotation guide rather than a training script: classify the differences into rule fidelity, honesty, sourcing, boundary and tone, and give positive and negative examples for each class.

The class most often omitted is "nearly as good": two correct answers that differ only in tone. Including such pairs forces a decision about which tone the assistant prefers; excluding them requires recording that the dimension stays unoptimised. Ambiguous handling leaves the model oscillating between two registers, and evaluation then scores poorly under both.

## Designing paired evaluation

Evaluation has to be isomorphic to the training objective; otherwise it cannot show whether the behaviour distribution improved. Practical components include held-out course questions that never entered training for offline evaluation, direct reading of sampled completions for tone and boundary behaviour, preference win rates from a judge model, and separate sets of out-of-scope and uncertain questions for refusal rate and phrasing. The evidence should be read together. If judge win rates rise while samples start avoiding substance, the model is pleasing the judge rather than improving. If refusal rates rise and ordinary questions are also refused, the boundary was drawn too tight. For a teaching assistant, a conservative refusal costs less than one confident out-of-scope answer.

## Fit criteria and key points

| Question | Conclusion |
|---|---|
| When TRL becomes appropriate | the goal moves from answering to answering within preference and boundary |
| Default path | SFT, then DPO, then reward modelling and GRPO |
| Main value | the assistant's quality standard becomes a trainable comparative signal |

The core task in this scenario is to turn "a good assistant" into comparable pairs, with criteria for rule fidelity, honesty, sourcing, boundary and tone. Staged training and isomorphic evaluation then support the conclusion. Without that work the model can only increase surface similarity; it cannot move on the quality differences.
`;export{e as default};