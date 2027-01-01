var e=`---
title: Wiring the Hugging Face training stack: templates, tokenization, and component boundaries
date: 2026-09-02
category: ai-basics
summary: Traces how JSONL conversations become token ids through chat templates and tokenizers, compares the training stack components, and provides a no-training pipeline check with troubleshooting.
tags: [model-fine-tuning, hugging-face]
keywords: [chat template, tokenizer, trainer, parameter-efficient fine-tuning, data pipeline]
draft: false
---

The JSONL data delivered in the previous chapter is readable by people; the model accepts only integer ids emitted by a tokenizer. If this handoff is wired incorrectly, loss still falls and checkpoints still appear, but those are correct computations over incorrect input, and the model never learns the intended behavior. The discovery often comes after hours of training have already been spent.

This stage does not train a model. It verifies one pipeline: JSONL conversations rendered through the chat template into text, converted by the tokenizer into token ids, and passed to a causal language model. Acceptance rests on visible rendered text and token counts, not on a falling loss curve.

## From JSONL to tokens

A computer cannot process Chinese characters or role names directly. The tokenizer converts the conversation template into token ids using the same rules the model was trained with. The model maps each id to a vector, passes it through many Transformer layers, and scores every vocabulary item. The trainer then checks whether the score of the target token is high enough and updates parameters.

\`\`\`mermaid
flowchart LR
 A[JSONL messages] --> B[chat template text]
 B --> C[tokenizer: integer ids]
 C --> D[causal LM: logits]
 D --> E[trainer: loss and gradients]
\`\`\`

If any link is misaligned, all downstream computations are untrustworthy. A falling loss shows only that optimization is running; it does not show that inputs and targets correspond correctly.

## Ownership of the chat template

A chat template is a model family's agreed layout for a conversation: how user and assistant turns are delimited, where the system prompt goes, and which special token closes a turn. The layout is not cosmetic. Qwen was trained with its own template, and replacing it with a hand-stitched "Q: ... A: ..." moves the input distribution away from the format the model has seen, slowing convergence and corrupting conversation boundaries.

The template follows the model rather than the caller. It ships as Jinja2 code inside the tokenizer's \`tokenizer_config.json\`, and \`apply_chat_template()\` guarantees that every caller renders the same layout.

Training and inference differ in one argument. Training uses \`add_generation_prompt=False\` because the sample already contains the full assistant answer and rendering runs to the end of the sequence. Inference uses \`True\`, opening the assistant slot after the user message so the model can generate. Inconsistent values mean training and evaluation use two different formats.

## Stack layers and parameter budgets

Fine-tuning is not a single-library task. Hugging Face splits the training stack into layers, each solving one concrete problem. Using these components reduces code volume and reuses implementations validated across many projects.

| Library | Problem it solves | Key artifact | Consequence of skipping it |
|---|---|---|---|
| Datasets | Uniform loading and transformation of large data | Memory-mapped cache, \`.map()\`, splits | Hand-rolled parsing and caching with complex memory management |
| Tokenizers | Speed and consistency from text to ids | Rust-implemented tokenizer | Slow tokenization; mismatched vocabularies misalign ids |
| Transformers | Loading and training models and tokenizers | \`AutoModel*\`, Trainer | Hand-written architecture loading and training loops |
| PEFT | Parameter-efficient fine-tuning | Adapters such as LoRA | Full-parameter tuning with high memory and storage cost |
| TRL | Standard alignment workflows | SFTTrainer, DPO | Hand-assembled alignment training, error-prone |

This chapter uses Datasets, Tokenizer (through \`AutoTokenizer\`), and Transformers plus Trainer; PEFT and TRL arrive in later chapters. One restriction applies from the start: the \`tokenizer.json\` trained in the previous stage must not be applied to Qwen. An open model's embedding weights are bound to its own vocabulary, so replacing the tokenizer makes the same id point at a different token and the output becomes garbage immediately.

Trainer answers how to train; which parameters train is an earlier decision that sets memory and storage budgets directly.

| Dimension | Full fine-tuning | PEFT (LoRA as an example) |
|---|---|---|
| What updates | All weights | Frozen base, small adapter only |
| Memory | All gradients and optimizer states | Adapter states only, substantially lower |
| Storage | A full weight copy per task | One base plus a few MB of adapter |
| Good fit | Plenty of data, new capability required | Behavior and format adaptation, limited memory |
| Risk | Overfitting, catastrophic forgetting | Limited capacity when rank is small |

The next stage first observes loss behavior under full fine-tuning and then uses PEFT for the actual fine-tune under limited memory. For now, understanding the division of labor and this comparison is sufficient.

## Trainer versus a hand-written loop

"Training is a forward pass, a backward pass, and a step inside a for loop" sounds simple, yet the details that must be correct are numerous: device placement and mixed precision, gradient zeroing and accumulation, scheduler step order, switching between \`model.train()\` and \`eval()\`, checkpoint save and resume, logging and evaluation loops, and multi-GPU execution. Each is a site of silent failure.

| Common hand-written loop error | Consequence |
|---|---|
| Omitting \`optimizer.zero_grad()\` | Gradients accumulate across batches; loss swings |
| Missing the \`train()\` and \`eval()\` switch | Dropout misbehaves; evaluation is distorted |
| Labels misaligned with inputs | The model learns to predict its own input, not the next token |
| Poor precision and device handling | Memory overflow, or training too slow to accept |
| Home-made checkpoint logic | Cannot resume after interruption; experiments fail to reproduce |

Trainer packages this work into configuration-driven components: declare \`TrainingArguments\`, pass model, tokenizer, and dataset, and the loop and its engineering are implemented inside the library, compatible with Datasets columns, the accelerator, and Hub uploads.

Encapsulation does not remove the need to understand. Loss, epoch, and batch remain required concepts; without them, error messages cannot be traced to a cause.

## Acceptance script and troubleshooting

Four components own one segment each, and each has a required check: the Dataset ends with the assistant message; the Tokenizer is the base model's own; Model and tokenizer share one \`model_id\`; Trainer waits until the next stage.

Create \`finetune/src/inspect_stack.py\`:

\`\`\`python
from pathlib import Path
from datasets import load_dataset
from transformers import AutoModelForCausalLM, AutoTokenizer

MODEL_ID = "Qwen/Qwen2.5-0.5B-Instruct"
data = load_dataset("json", data_files={
    "train": "finetune/data/train.jsonl",
    "validation": "finetune/data/valid.jsonl",
})
tokenizer = AutoTokenizer.from_pretrained(MODEL_ID)
if tokenizer.pad_token is None:
    tokenizer.pad_token = tokenizer.eos_token

def render(example):
    return {"text": tokenizer.apply_chat_template(
        example["messages"], tokenize=False, add_generation_prompt=False
    )}

rendered = data.map(render)
sample = rendered["train"][0]["text"]
ids = tokenizer(sample, truncation=True, max_length=512)["input_ids"]
print("train/valid:", len(rendered["train"]), len(rendered["validation"]))
print("pad/eos:", tokenizer.pad_token_id, tokenizer.eos_token_id)
print("token count:", len(ids))
print("rendered sample:\\n", sample)
model = AutoModelForCausalLM.from_pretrained(MODEL_ID)
print("model vocab:", model.config.vocab_size, "tokenizer vocab:", len(tokenizer))
Path("finetune/reports/stack-check.txt").write_text(sample, encoding="utf-8")
\`\`\`

Run \`python -m finetune.src.inspect_stack\` from the project root. Expect train and validation counts, a nonzero token count, and a \`stack-check.txt\`. The tokenizer vocabulary should not exceed the model's configured \`vocab_size\`, though the two need not be equal: Qwen2.5-0.5B-Instruct pads its embedding matrix for hardware alignment, giving a model-side \`vocab_size\` of 151936 against a tokenizer length of 151665, with the extra rows never referenced by a real id. Open \`stack-check.txt\` and confirm that system, user, and assistant all appear with the answer text. If only the user question appears, the assistant entry in the JSONL is malformed and the data needs correction.

\`max_length=512\` is this exercise's ceiling. Record every sample's token length in the report; truncation silently drops the tail of a long answer. Raising the ceiling reflexively is not the fix: first confirm memory can carry \`batch_size × length\`.

The other trap is the \`add_generation_prompt\` flag. Training uses \`False\`, inference uses \`True\`, and inconsistency teaches wrong conversation boundaries, restarting an assistant turn exactly where it should keep answering.

After this step there should be a reproducible environment record: longest token count, pad and eos ids, model ID, and \`transformers\` version. Three failure modes are typical. A \`ValueError\` reporting that \`tokenizer.chat_template is not set\` means the tokenizer provides no template or the version is unsupported; confirm the template against the model card and re-check. \`CUDA out of memory\` can be avoided here by checking format on CPU before considering the GPU in the next stage. A rendered text that shows user but no assistant means the JSONL structure is wrong and the data must be fixed.

## Key points

- Validate the pipeline before training: JSONL reaches the model through the chat template and tokenizer, and any misalignment yields normal-looking but wrong results.
- The template follows the model, and training versus inference differs only in \`add_generation_prompt\`.
- Datasets, Tokenizers, Transformers, PEFT, and TRL work in layers, while the choice between full fine-tuning and PEFT sets the parameter budget.
- The tokenizer vocabulary can be smaller than the model's \`vocab_size\` because of embedding padding; model and tokenizer must still come from the same checkpoint.
`;export{e as default};