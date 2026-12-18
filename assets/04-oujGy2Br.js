var e=`---
title: Stability limits and the evaluation evidence chain in alignment training
date: 2026-09-04
category: ai-basics
summary: How DPO, reward models and PPO/GRPO fail through preference-data noise, reward drift and train-inference mismatch, and how an auditable evaluation chain constrains claims.
tags: [framework, training, fine-tuning, trl, evaluation, stability]
keywords: [direct preference optimization, reward model, group relative policy optimization, train-inference mismatch, evaluation evidence chain]
draft: false
---

A falling loss is not evidence that alignment succeeded. In the TRL training stack, DPO convergence only establishes that the offline preference objective has decreased on the supplied data. Project time is more often consumed by a different set of questions: whether rollouts are stable, whether the reward signal can be trusted, whether the reference policy has drifted, whether the weights used for sampling and for updating agree, and whether evaluation results reproduce. These are properties of the optimisation process and of the engineering boundary, and none of them is visible in a loss curve.

It helps to separate three notions of stability. Numerical stability concerns gradients, probability distributions and floating-point behaviour. Optimisation stability concerns the size of policy updates within the trust region. Evaluation stability concerns whether conclusions hold across samples and judges. Monitoring the training loss covers at most part of the first.

## Limits of offline preference optimisation

Direct Preference Optimization (DPO) rewrites the KL-constrained reward-maximisation problem as a supervised objective over static preference pairs:

$$
\\mathcal{L}_{\\mathrm{DPO}}(\\pi_\\theta;\\pi_{\\mathrm{ref}})=-\\mathbb{E}_{(x,y_w,y_l)}\\left[\\log\\sigma\\left(\\beta\\log\\frac{\\pi_\\theta(y_w\\mid x)}{\\pi_{\\mathrm{ref}}(y_w\\mid x)}-\\beta\\log\\frac{\\pi_\\theta(y_l\\mid x)}{\\pi_{\\mathrm{ref}}(y_l\\mid x)}\\right)\\right]
$$

Here $\\pi_{\\mathrm{ref}}$ is the reference policy, $\\beta$ is the strength of the KL constraint, and $\\sigma$ is the sigmoid. A larger $\\beta$ restricts how far the policy may move from the reference; \`loss_type\` determines how a preference pair becomes a gradient, and variants such as sigmoid, hinge and IPO differ in tolerance to noisy labels and unpaired data.

The boundary follows from this formulation. DPO is steadier than online RLHF, but correctness is transferred to the data and hyperparameters. Whether the pairs are clean, whether chosen and rejected express a stable preference, whether the reference model matches the policy initialisation, and whether both hyperparameters are sensible: any failure here still produces convergence, just toward an uncontrolled policy. The reference model supplies the KL anchor and defines the reachable policy space; a poor choice tilts the objective.

## Drift in the reward standard

\`RewardTrainer\` fits a scalar reward model on pairwise comparisons, with the Bradley–Terry objective:

$$
\\mathcal{L}_{\\mathrm{RM}}(\\theta)=-\\mathbb{E}_{(x,y_w,y_l)}\\left[\\log\\sigma\\left(r_\\theta(x,y_w)-r_\\theta(x,y_l)\\right)\\right]
$$

What the model learns is not an abstract notion of quality but features correlated with quality in the annotation data: length, formatting, a stock opening, a particular tone of caution. Once the labelling standard is systematically skewed, PPO or GRPO amplifies the skew, because raising the reward is the entire objective they optimise.

Hard cases for reward models fall into three categories: whether the signal agrees with human standards, whether reward hacking appears during training, and whether the model responds only to surface patterns. Practical checks include preference accuracy and margin distributions on held-out pairs, ablations that control for length and format, and decomposing the reward into multiple dimensions to observe whether the policy moves only along the dimension that is easiest to inflate.

## Rollout variance and train-inference mismatch

Each PPO metric corresponds to a failure mode: KL measures drift from the reference, entropy measures how concentrated the output distribution has become, clipfrac is the fraction of updates that were clipped, ratio is the probability ratio between the updated and the previous policy, and eos statistics such as \`val/num_eos_tokens\` measure whether generations terminate in reasonable places. When several of them rise together, rollout variance has usually left the trust region.

GRPO removes the value network and normalises advantages by the group mean and standard deviation of several samples per prompt, so the reward standard deviation (reward_std) serves as both a statistic and a diagnostic, while clip_ratio measures the fraction of the GRPO objective that falls outside the clipping bounds. With vLLM sampling a further mismatch appears: the generation engine runs weights that lag behind the trainer, so policy lag introduces a numerical gap that importance-sampling correction compensates. TRL enables this correction by default when vLLM is used and exposes \`vllm_importance_sampling_correction\` to disable it. Deployment adds a choice between server mode, which separates inference and training processes, and colocate mode, which shares resources to reduce communication at the cost of tighter coupling.

## Evaluation as an evidence chain

A single reward curve is easy to misread. A workable report places several things side by side: offline evaluation results, reward, accuracy and margin figures, a batch of completions that can be read directly, preference win rates from a judge model, and whether safety and refusal behaviour degraded in the same round. These sources constrain each other. If the judge reports improvement while the samples read as emptier, the judge is unreliable. If scores rise while the refusal rate falls, the gain was paid for with the safety boundary. Only an auditable, reproducible chain of evidence supports an alignment claim.

## Risk cards and common misconceptions

Each row below needs a concrete way to rule the risk out.

| Risk | Symptom | Ruling out |
|---|---|---|
| DPO | noisy preference data, poor reference or hyperparameters | consistency sampling, held-out preference accuracy and margin |
| Reward | the standard drifts and is amplified by the policy | independent pair evaluation, length and format ablations |
| PPO / GRPO | rollout variance, KL drift, high clipping, train-inference mismatch | joint metric monitoring, importance-sampling correction |
| Evaluation | a single metric misleads | offline evaluation, sample reading, judge win rates, safety regression |

Two misconceptions recur. The first treats a falling loss or a single improved metric as behavioural improvement, ignoring the gap between training and evaluation distributions. The second assumes GRPO needs neither a reference policy nor a KL term. In fact GRPO still applies a configurable KL coefficient against the reference policy; setting it to zero is an explicit design decision rather than the default semantics.
`;export{e as default};