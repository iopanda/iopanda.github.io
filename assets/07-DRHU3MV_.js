var e=`---
title: "Preference optimization: relative preference and the constraints of DPO"
date: 2026-09-02
category: ai-basics
summary: "Preference optimization captures relative trade-offs that supervised fine-tuning cannot; the article covers preference pairs, the identical-prompt rule, beta's KL role, and DPO's reference policy and safety limits."
tags: [model-alignment, preference-optimization]
keywords: [direct preference optimization, preference data, KL constraint, reference policy, human-feedback alignment]
draft: false
---

Supervised fine-tuning (SFT) defines what an answer should look like, but many situations require a finer distinction: both answers are correct, yet one is concise, grounded, and refuses when refusal is appropriate, while the other wanders at length and inserts an unsupported claim. A target answer describes the form of the first response but cannot state that it is preferable when either would do. Preference optimization addresses this relative preference by pairing a preferred and a dispreferred response to the same question.

## The expressive boundary of supervised fine-tuning

An SFT sample consists of one question and one target answer, and the learning signal raises the likelihood of that answer's continuation. It teaches the shape of an answer but cannot express the reliability difference between two workable responses. Preference optimization trains on a chosen and a rejected response to the same prompt together, pushing the model to raise its relative preference for the former. The division of labor is that SFT imitates and preference optimization compares.

| Aspect | SFT | Preference optimization (DPO) |
|---|---|---|
| Data shape | One question maps to one target answer | One prompt maps to a chosen/rejected pair |
| Learning signal | Raise the likelihood of the target continuation | Widen the preference gap between chosen and rejected |
| Can express | What an answer should look like | Which of two valid answers is more reliable and boundary-respecting |
| Limit | Cannot express relative trade-offs; the target answer may not be optimal | Reflects only trade-offs in the preference data; adds no knowledge and still hallucinates |

## Constructing preference pairs

Each preference sample has three fields. chosen is the answer a human judged more compliant for the same question; rejected is the discarded answer, which need not be wrong and is often merely second best; a written human rationale for why chosen is better is required as well, since it is both a precondition for interpretability and a basis for later review.

The identical-prompt rule is the experimental discipline of preference learning. The only variable allowed to change is the answer itself. If chosen and rejected use different prompts, the model cannot tell whether output differences come from answer quality or from question difficulty, topic, and wording; it may learn "this phrasing pairs with that reply" rather than "this reply is better." Likewise, the two answers should differ only in quality. A longer answer is not automatically better, and a longer answer containing fabricated content is worse.

$\\beta$ is the DPO hyperparameter that controls the strength of the KL constraint against the reference policy. A larger $\\beta$ keeps the model closer to the reference and makes updates more conservative; a smaller $\\beta$ weakens the constraint, produces a more visible shift in the preference direction, and raises the risk of drifting from the reference.

## DPO's implicit reward and constraints

Classic reinforcement learning from human feedback (RLHF) needs two stages: train a reward model, then use proximal policy optimization (PPO) to maximize reward. The pipeline is heavy and difficult to tune. Direct Preference Optimization (DPO) starts from the observation that preference data alone suffices to define an implicit reward, so alignment becomes a binary-style loss without the reward model or PPO:

$$
\\mathcal{L}_{\\mathrm{DPO}}(\\pi_\\theta;\\pi_{\\mathrm{ref}})
= -\\mathbb{E}_{(x,y_w,y_l)}\\left[\\log \\sigma\\left(\\beta \\log \\frac{\\pi_\\theta(y_w\\mid x)}{\\pi_{\\mathrm{ref}}(y_w\\mid x)} - \\beta \\log \\frac{\\pi_\\theta(y_l\\mid x)}{\\pi_{\\mathrm{ref}}(y_l\\mid x)}\\right)\\right]
$$

DPO does not push toward the preference without constraints; the loss contains two. The first is a reference anchor: the pre-training model serves as the reference policy, and the sequence-level log-probability ratio $\\log(\\pi_\\theta(y\\mid x)/\\pi_{\\mathrm{ref}}(y\\mid x))$ measures how far the policy has moved from it, so the model can satisfy the preference data without erasing too much of what pretraining taught. The second is the KL strength $\\beta$, which trades preference gain against the cost of deviating from the reference and sets the tightness of that constraint.

This chapter continues to use LoRA, updating only the adapter with the base frozen. That adds another engineering constraint and keeps parameter deviation small, a conservatism that small-sample preference training needs in particular.

## What preference optimization cannot replace

Preference optimization reflects only the trade-offs embedded in its data and training setting, and it is not a substitute for safety mechanisms. If the data contains bias or hate, the model may learn to amplify it rather than refuse, because the choice of rejected is itself a value input. Preference training does not change the model's underlying knowledge or guarantee factual accuracy, so hallucination does not disappear. Policy, access control, human review, and safety evaluation form a separate mechanism, and none can be omitted.

With little data, overfitting to style is also likely: the model learns more polite and longer phrasing while observable behavior does not become more reliable. The hands-on activity must therefore validate on questions that took no part in training.

## A minimal DPO run and behavioral verification

Create \`finetune/data/preferences.jsonl\`, with one preferred and one dispreferred answer per line for the same question:

\`\`\`json
{"prompt":[{"role":"system","content":"You are a course teaching assistant. Say you do not know when there is no basis."},{"role":"user","content":"Can a primary key repeat?"}],"chosen":[{"role":"assistant","content":"No. A primary key uniquely identifies each row, so its values must be unique and cannot be NULL."}],"rejected":[{"role":"assistant","content":"A primary key can generally repeat as long as queries stay fast."}]}
\`\`\`

The data should contain at least 15 pairs covering three categories: grounded correct answers, refusal to fabricate, and compliance with a concise format. A human writes the rationale for each pair, and rejected must contain no hate, private information, or malicious instructions that should not be trained on repeatedly. The check rules are shown below.

| Check | Requirement |
|---|---|
| Identical prompt | chosen and rejected share the same question; no substitution |
| Acceptable rejected | Merely second best, with no hate, privacy, or malicious instructions |
| Explainable rationale | The reason chosen is better can be stated, not "longer and more polite" |
| Three categories covered | Grounded correctness, refusal to fabricate, and concise format all present |

First extend \`check_data.py\` with a check that every line has all three fields and that the prompt portion is word-for-word identical between chosen and rejected. Then create \`finetune/src/train_dpo.py\`:

\`\`\`python
from datasets import load_dataset
from peft import LoraConfig
from transformers import AutoModelForCausalLM, AutoTokenizer, TrainingArguments
from trl import DPOTrainer

model_id = "Qwen/Qwen2.5-0.5B-Instruct"
data = load_dataset("json", data_files="finetune/data/preferences.jsonl", split="train")
tokenizer = AutoTokenizer.from_pretrained(model_id); tokenizer.pad_token = tokenizer.eos_token
model = AutoModelForCausalLM.from_pretrained(model_id)
args = TrainingArguments(output_dir="finetune/runs/dpo-v1", per_device_train_batch_size=1,
    gradient_accumulation_steps=8, learning_rate=5e-6, num_train_epochs=1,
    logging_steps=1, report_to="none", seed=42)
peft = LoraConfig(r=8, lora_alpha=16, target_modules=["q_proj", "v_proj"], task_type="CAUSAL_LM")
trainer = DPOTrainer(model=model, args=args, train_dataset=data, processing_class=tokenizer,
    peft_config=peft, beta=0.1)
trainer.train(); trainer.save_model("finetune/runs/dpo-v1/adapter")
\`\`\`

Run three training steps first and check whether the log shows \`rewards/chosen\`, \`rewards/rejected\`, or the equivalent metrics in the current release. TRL renames metrics across versions; when an error reports a missing field, adjust to the API in the official documentation for that version instead of mixing in syntax from an old tutorial. If those metrics are absent, look up the equivalent field in the current docs; if training ends immediately with unchanged metrics, check whether \`preferences.jsonl\` loaded correctly and has enough rows.

After training, select at least five questions that took no part in preference training, and compare the SFT and DPO adapters with the same random seed and parameters, recording every output and failure. More polite answers are not a success criterion; at least one observable behavior must have genuinely changed, such as refusing when there is no basis or no longer spending a long passage circling a simple question. If only the wording is more courteous and longer, the model has likely overfit the style of the preference data.

## Key points

- SFT expresses the shape of an answer; preference optimization expresses the relative trade-off between valid answers.
- Preference pairs must share one prompt, leaving answer quality as the only variable.
- DPO constrains deviation through a reference policy and $\\beta$; a larger $\\beta$ means a stronger KL constraint and more conservative updates.
- DPO removes the reward model and PPO but does not change underlying knowledge or guarantee factual accuracy.
- Preference training cannot replace policy, permissions, human review, or safety evaluation.
`;export{e as default};