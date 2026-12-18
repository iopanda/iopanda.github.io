var e=`---
title: A unified view of SFT, reward modeling, DPO and online policy optimization
date: 2026-09-04
category: ai-basics
summary: Four post-training methods usually discussed separately, returned to one stage chain, with the signal each stage adds and the criteria for stopping at DPO.
tags: [framework, training, fine-tuning, trl, sft, dpo, ppo, reward-modeling]
keywords: [supervised fine-tuning, preference optimization, DPO, PPO, GRPO, reward model]
draft: false
---

Treating SFT, reward modeling, DPO and online policy optimization as four independent methods obscures the continuity of their training signals. All four address different stages of one problem: once a model has basic behaviour, how to express and optimize the relative quality of outputs. In TRL's organization they are components of one post-training system at different stages, not interchangeable algorithm options.

The choice among them depends on the signal type a project holds and the training regime it permits. The following sections describe each method's mechanism, preconditions and costs in stage order, then state the criteria for moving between stages.

## Supervised fine-tuning as the behaviour floor

SFT is the most common starting point in post-training. It settles whether a model answers when instructed, follows the expected template, and lands in the target task distribution. These look like minimum requirements, but without them later preference optimization has no comparable output distribution to build on.

SFT provides a behaviour floor and does not constitute the end of alignment. It moves a model from being able to answer to answering plausibly, yet it cannot decide between two plausible answers. This explains a common misdiagnosis: when results after SFT appear insufficient, adding demonstrations yields diminishing returns because the missing element is a comparison signal, not more demonstrations.

The output format fixed during SFT constrains later stages. A wrong template or inconsistent handling of special tokens does not appear in the SFT loss, but later shows up as an advantage margin that fails to widen. Such symptoms are readily attributed to the algorithm; their actual source is a data interface that was never aligned.

## Reward modeling as explicit preference

Reward modeling makes better and worse explicit as a scorable function. The training objective gives the chosen response a higher score than the rejected one. Its value lies not in the score itself but in three consequences occurring together: preference becomes a computable function rather than a text label; PPO-style methods obtain a formal reward signal; and quality judgment becomes an object that can be trained and tested.

Once a scorer exists, the criterion in team discussions changes from which passage reads better to whether the reward model agrees and on which samples it is systematically biased. The reward model itself requires training and validation, and its bias is passed directly to the downstream policy. It should therefore be checked on held-out samples before being connected to PPO rather than immediately after training.

## DPO without an explicit reward model

Direct Preference Optimization (DPO) optimizes the log-likelihood gap between chosen and rejected responses directly, widening the preference margin relative to a reference model without training an explicit reward model. Its objective is:

$$
\\mathcal{L}_{\\mathrm{DPO}}(\\theta) = -\\mathbb{E}_{(x,y_w,y_l)}\\left[\\log \\sigma\\left(\\beta\\left(\\log \\frac{\\pi_\\theta(y_w\\mid x)}{\\pi_{\\mathrm{ref}}(y_w\\mid x)} - \\log \\frac{\\pi_\\theta(y_l\\mid x)}{\\pi_{\\mathrm{ref}}(y_l\\mid x)}\\right)\\right)\\right]
$$

The reference model does not score responses; it supplies a constraint baseline that suppresses damage to existing language ability while the policy shifts toward preference. DPO became popular because three properties hold together: it is simpler to implement than PPO/RLHF, it expresses preference more directly than plain SFT, and it is sufficient for most offline preference settings. It compresses alignment from a multi-model system into a training job that starts like SFT.

The cost lies in its preconditions. DPO learns only comparisons present in the data, so preferences outside the data never enter the objective. It is offline, so the model does not sample new responses during training and is unlikely to discover better answers outside the data distribution. When annotation quality is low, DPO learns that bias faithfully.

## Online policy optimization with PPO and GRPO

PPO and GRPO move training into policy learning: the model generates responses and then updates the policy from an external reward or a group-relative reward. Rollout, KL constraints, entropy and clip ratio become explicit stability concerns in the loop, each adding a variable that requires tuning. The PPO clipped objective is:

$$
\\mathcal{L}^{\\mathrm{CLIP}}(\\theta) = \\mathbb{E}_{t}\\left[\\min\\left(r_t(\\theta)\\hat{A}_t,\\ \\mathrm{clip}\\left(r_t(\\theta), 1-\\epsilon, 1+\\epsilon\\right)\\hat{A}_t\\right)\\right]
$$

The gain is exploration: the model is evaluated on samples it produces, covering paths beyond the annotated data. Reward sources differ. PPO receives an externally supplied reward, commonly from a reward model but possibly from rules or a verifier; GRPO constructs advantages from the relative quality of responses within one group, removing the separate value model. The shared change is that training moves from reading data to a generate–evaluate–update loop, and the optimization problem moves from label learning to policy learning.

## Stage selection and stopping points

A typical chain runs from SFT, which establishes usable answers, to reward modeling, which forms a quality judgment, then DPO for stable optimization on offline preference data, and finally PPO or GRPO when online exploration and policy updates are genuinely required.

| Method | Training signal | Main constraint |
|---|---|---|
| SFT | Demonstrations | Output distribution and format |
| Reward modeling | Pairwise comparisons | Generalization of the scorer |
| DPO | Offline preference pairs | Data coverage |
| PPO / GRPO | Online samples and reward | Rollout cost and training stability |

The order can be skipped with an explicit reason. Moving from SFT directly to PPO commonly produces an unreliable reward signal and a policy that exploits its defects. Staying on DPO indefinitely runs into data coverage limits in settings that require exploration. Deciding where to stop is equivalent to deciding whether the missing element is demonstrations, comparisons or exploration.

Under most engineering constraints, DPO is the cost-effectiveness inflection point of the chain: earlier stages gain mainly from data quality, while later stages trade engineering complexity and compute for exploration.

## Key points

- SFT determines the behaviour floor and output format; preference optimization depends on its output distribution.
- Reward modeling converts preference into a scorer whose bias propagates downstream.
- DPO replaces an explicit reward model with a reference constraint and suits offline preference data; coverage is bounded by the data.
- PPO and GRPO add rollouts and policy updates; GRPO removes the value model via group-relative advantages.
- Stage selection depends on whether demonstrations, comparisons or exploration are missing.
`;export{e as default};