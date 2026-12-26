var e=`---
title: "Supervised Fine-Tuning: Loss Scope and Training Configuration"
date: 2026-09-02
category: ai-basics
summary: Explains the loss scope and training configuration of supervised fine-tuning, and how validation loss separates learned behavior from memorization.
tags: [model-fine-tuning, sft]
keywords: [supervised fine-tuning, cross-entropy loss, gradient accumulation, overfitting, LoRA]
draft: false
---

Supervised fine-tuning (SFT) retains the autoregressive objective of pretraining; only the corpus changes, from general text to reviewed instruction-response examples. When training runs on a few hundred examples, the loss curve typically falls steadily, yet the fall alone does not show whether the model learned a transferable answering style or memorized each example verbatim. The distinction depends on where the loss is computed, which settings control the optimization, and how validation loss evolves.

## Training Objective and Supervision Signal

SFT minimizes next-token cross-entropy at every position of the sequence:

$$
\\mathcal{L}=-\\frac{1}{|\\mathcal{T}|}\\sum_{t\\in\\mathcal{T}}\\log p_\\theta(y_t\\mid y_{<t},x)
$$

Here $\\mathcal{T}$ is the set of positions included in the loss and $y_t$ is the true next token at that position. A sample is assembled into a token sequence of system prompt, user question, and reference answer, and labels are the input sequence shifted right by one position. Padding positions carry no supervision and must be excluded with the ignore index \`-100\`; otherwise the empty slots would be treated as ordinary labels.

Whether the user question contributes to the loss is configurable. TRL exposes \`assistant_only_loss=True\` for chat format and \`completion_only_loss=True\` for prompt-completion format, restricting the loss to the answer; by default, every non-padding token contributes. Both modes imitate the continuation distribution in the examples and do not inject new facts into the model. A low loss indicates that the model reproduces the answer style and phrasing patterns of the examples; it does not establish that the content is correct.

## Training Configuration

| Setting | What it controls | Value in this experiment |
|---|---|---|
| epoch | Number of complete passes over the training set | 1 |
| batch size | Samples processed per forward and backward pass | 1 |
| gradient accumulation | Number of small batches accumulated before an update | 8 |
| learning rate | Size of the parameter step per update | \`2e-4\` |

One epoch is one complete pass over the training set. On a small dataset, additional epochs rapidly increase the ability to reproduce training samples verbatim, so the baseline uses a single epoch. Batch size determines how many samples inform each update: a larger batch gives a more stable gradient estimate and raises the activation and intermediate memory footprint. Gradient accumulation sums gradients over several small batches before one optimizer step, which matches a larger effective batch while keeping peak memory at the level of a single batch. With batch size 1 and accumulation 8, parameters update once per eight examples.

The learning rate sets the displacement of each update. LoRA training commonly starts near \`2e-4\`; a value that is too high makes the loss oscillate or diverge, while a value that is too low leaves the parameters nearly unchanged after one epoch. These four settings together determine the optimization trajectory, and omitting any of them makes a training run irreproducible.

## Validation Loss as Generalization Evidence

Training loss measures only how closely the model fits the training set, and its decline is not evidence of generalization. Validation loss is computed on held-out examples that never participate in gradient updates. If the model only memorizes training samples, validation loss does not fall alongside training loss and usually plateaus or rises late in training, a direct signal of overfitting.

Evaluating validation loss at fixed intervals and restoring the checkpoint with the lowest validation loss at the end of training is the standard way to judge whether a transferable behavior has been learned. Validation loss falling together with training loss indicates that the answering style works on unseen examples; training loss falling while validation loss rises indicates that optimization has turned toward memorization. The evidence has a clear boundary: low validation loss shows that model outputs match the distribution of the examples, not that the answers are factually correct. SFT does not extend the knowledge boundary of the model, and hallucination does not disappear.

## Choosing Parameter-Efficient Fine-Tuning

Whether to update all parameters is a structural decision made before training. Full fine-tuning stores gradients and optimizer states for every parameter, so memory demand far exceeds inference, and each task requires a complete weight copy. It suits cases with abundant data and compute where model behavior must change substantially, and its main risks are overfitting and catastrophic forgetting.

Parameter-efficient fine-tuning (PEFT) freezes the base weights and trains only a small low-rank adapter. Trainable parameters and optimizer states shrink accordingly, and multiple tasks can share one base, at the cost of limited adaptation capacity that may fail to learn complex behavior. For a supervised fine-tuning baseline on consumer hardware, low-rank adaptation (LoRA) is a common compromise.

## Training Pipeline and Code

\`SFTTrainer\` is TRL's wrapper around the Transformers \`Trainer\`. It receives a model, datasets, \`TrainingArguments\`, a tokenizer, and a LoRA configuration, and handles chat-template application, tokenization, truncation, batch assembly, label construction, gradient accumulation, optimizer steps, learning-rate scheduling, validation, and checkpoint saving. It does not judge whether answers are correct, and it does not select data or hyperparameters.

\`\`\`python
from datasets import load_dataset
from peft import LoraConfig
from transformers import AutoModelForCausalLM, AutoTokenizer, TrainingArguments
from trl import SFTTrainer

model_id = "Qwen/Qwen2.5-0.5B-Instruct"
data = load_dataset("json", data_files={"train":"finetune/data/train.jsonl", "validation":"finetune/data/valid.jsonl"})
tokenizer = AutoTokenizer.from_pretrained(model_id)
tokenizer.pad_token = tokenizer.eos_token
model = AutoModelForCausalLM.from_pretrained(model_id)

args = TrainingArguments(
    output_dir="finetune/runs/sft-v1", num_train_epochs=1,
    per_device_train_batch_size=1, per_device_eval_batch_size=1,
    gradient_accumulation_steps=8, learning_rate=2e-4,
    logging_steps=1, eval_strategy="steps", eval_steps=5,
    save_strategy="steps", save_steps=5, load_best_model_at_end=True,
    report_to="none", seed=42,
)
peft = LoraConfig(r=8, lora_alpha=16, lora_dropout=0.05,
                  target_modules=["q_proj", "v_proj"], task_type="CAUSAL_LM")
trainer = SFTTrainer(model=model, args=args, train_dataset=data["train"],
    eval_dataset=data["validation"], processing_class=tokenizer,
    peft_config=peft, max_length=512)
trainer.train()
trainer.save_model("finetune/runs/sft-v1/best-adapter")
tokenizer.save_pretrained("finetune/runs/sft-v1/best-adapter")
\`\`\`

Attention projection layers are named differently across architectures, so \`target_modules\` must be checked against the model card before running, confirming that \`q_proj\` and \`v_proj\` are the actual names. The log should contain both training loss and validation loss; when validation loss is missing, check the validation path and whether the file is empty. Verify the loss trend, checkpoints written by step, and the trainable parameter count, which should correspond only to the adapter.

## Result Verification and Reporting

Run a few steps to confirm the pipeline first, then execute the complete training. The report should record training and validation loss, wall time, device, and trainable parameter count, and compare outputs on a fixed set of questions before and after fine-tuning, storing both results side by side. When training loss is very low while validation loss rises, overfitting deserves attention before additional epochs. Insufficient memory calls for the next chapter's QLoRA rather than truncating all samples. When validation loss looks healthy but answers remain wrong, return to data review and baseline comparison; SFT is not a guarantee of factual correctness.
`;export{e as default};