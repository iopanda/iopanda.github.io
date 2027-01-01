var e=`---
title: "LoRA: Low-Rank Adaptation, Mechanism and Configuration"
date: 2026-09-02
category: ai-basics
summary: Explains the cost of full fine-tuning, the low-rank decomposition, the role of rank, alpha, dropout and target modules, and how to validate an adapter load.
tags: [model-fine-tuning, lora]
keywords: [LoRA, low-rank decomposition, parameter-efficient fine-tuning, adapter, catastrophic forgetting]
draft: false
---

LoRA confines trainable parameters to two low-rank matrices while keeping the base weights frozen. The values of rank, alpha, dropout, and target_modules are design variables with explicit meanings rather than empirical conventions. This section starts from the cost structure of full fine-tuning and then covers the origin of the low-rank increment, the role of each parameter, verification of injected layers, and standalone adapter loading.

## Cost Structure of Full Fine-Tuning

A 0.5B model has roughly five hundred million parameters. Under full fine-tuning, every parameter needs a gradient and optimizer state in addition to its weight; Adam maintains first and second moments per parameter. Training memory often reaches several times the weight footprint, and even a 0.5B model strains a consumer GPU while larger models scale proportionally. Freezing the base leaves only weights and a small adapter in training memory, a gap of up to an order of magnitude.

Storage costs are equally significant. One full fine-tune produces a complete weight copy that can reach tens of gigabytes; a LoRA adapter usually occupies tens of megabytes, so several versions fit in one directory. Keeping a full model each for a database tutor, a Python tutor, and a writing assistant is uneconomical. Sharing one frozen base and attaching one adapter per task turns version switching into a change of load path. Changing all parameters also makes overfitting more likely and can erase knowledge the base already holds.

| Aspect | Full fine-tuning | PEFT (such as LoRA) |
|---|---|---|
| Updated parameters | All model weights | A small set of added low-rank matrices |
| Memory and storage | Large gradients and optimizer states; a full copy per version | Frozen base; only tens of MB of adapter |
| Multiple versions | One full copy per domain, expensive | One base with several adapters, switched by path |
| Suitable cases | Large data, ample compute, substantial behavior change | Consumer hardware, rapid experiments, many versions |
| Main risk | Overfitting, catastrophic forgetting | Limited capacity; complex behavior may not be learned |

The last two rows deserve attention. LoRA compresses trainable parameters to a small set at the cost of limited adaptation capacity; it is better suited to shifting output tendencies on top of existing capability than to teaching the base a capability it entirely lacks.

## Decomposition of the Low-Rank Increment

Fine-tuning makes small corrections to pretrained weights rather than relearning language. The LoRA paper (Hu et al., 2021) observes that the increment ΔW learned by full fine-tuning tends to have low intrinsic rank: the matrix is large, but its effective independent directions are few. If ΔW has rank at most r, it factors into two thin matrices:

$$
\\Delta W = BA
$$

where $B\\in\\mathbb{R}^{d\\times r}$ and $A\\in\\mathbb{R}^{r\\times d}$, reducing the parameter count from $d^{2}$ to $2dr$. When $r$ is far below $d$, full parameters grow quadratically in $d$ while low-rank parameters grow linearly, giving a compression ratio of about $d/(2r)$; with $d=4096$ and $r=8$, the ratio is roughly 256.

The forward pass changes from $h=Wx$ to:

$$
h=Wx+\\frac{\\alpha}{r}BAx
$$

where $W$ is frozen and $BA$ supplies the increment. B is initialized to zero so the increment starts from nothing and inserting the adapter does not make model behavior jump. An adapter stores the factorization of ΔW rather than complete weights, so it must be paired with the same base, meaning the same architecture and tokenizer. The report should record both the base model ID and the adapter path; an adapter link alone does not reproduce the result.

## Role of Key Parameters

| Parameter | What it controls | Meaning | Value in this experiment |
|---|---|---|---|
| \`r\` | Middle dimension of the decomposition, the rank ceiling of ΔW | Sets adaptation capacity; increasing it raises expressiveness and memory together | compare 4 and 16 |
| \`lora_alpha\` | Scale factor on the increment; what takes effect is \`alpha / r\` | Magnifies or shrinks the values of BA | 8 and 32 |
| \`lora_dropout\` | Fraction of activations entering the adapter set to zero during training | Regularizer on the adapter, off at inference | 0.05 |
| \`target_modules\` | Layers receiving LoRA | Which projections are modified; names vary by architecture | \`["q_proj","v_proj"]\` |

The factor actually multiplying the increment is \`alpha / r\`, not alpha itself. Both r=4 with alpha=8 and r=16 with alpha=32 have a scale of 2, so holding that ratio fixed makes r the only variable, which is what makes the controlled comparison valid. Dropout applies only during training, randomly dropping part of the activations entering the adapter to discourage memorizing training samples. It switches off at inference, and with \`do_sample=False\` the same configuration produces deterministic output.

\`target_modules\` determines how many parameters are trainable and where they sit. More injected layers and larger r mean more parameters. \`q_proj\` and \`v_proj\` cover the query and value projections of attention, among the more sensitive locations for behavior correction. Layer names differ across architectures; GPT-NeoX, for example, uses the fused \`query_key_value\`, so copying literally triggers a missing-module error or injects into unintended locations.

## Verifying Target Modules and Running a Controlled Comparison

Injected layers should be checked against the model structure rather than inferred from names:

\`\`\`bash
python -c "from transformers import AutoModelForCausalLM as A; m=A.from_pretrained('Qwen/Qwen2.5-0.5B-Instruct'); print([n for n,_ in m.named_modules() if n.endswith('q_proj') or n.endswith('v_proj')][:8])"
\`\`\`

Compare the output with \`target_modules\` in \`LoraConfig\`; when names differ, change the configuration rather than the model structure. Then copy the previous chapter's \`train_sft.py\` to \`train_lora_compare.py\` and keep data, random seed, step count, learning rate, and evaluation questions fixed while swapping only two configurations:

\`\`\`python
small = LoraConfig(r=4, lora_alpha=8, lora_dropout=0.05,
    target_modules=["q_proj", "v_proj"], task_type="CAUSAL_LM")
large = LoraConfig(r=16, lora_alpha=32, lora_dropout=0.05,
    target_modules=["q_proj", "v_proj"], task_type="CAUSAL_LM")
\`\`\`

Print the trainable parameter ratio immediately after the adapter is created:

\`\`\`python
trainable = sum(p.numel() for p in trainer.model.parameters() if p.requires_grad)
total = sum(p.numel() for p in trainer.model.parameters())
print(f"trainable={trainable:,}/{total:,} ({100*trainable/total:.3f}%)")
\`\`\`

Trainable parameters form a tiny fraction, usually well below 1%, and the ratio for r=16 is roughly four times that for r=4. That number is direct evidence of what LoRA saves. The two runs must write to separate directories, \`runs/lora-r4\` and \`runs/lora-r16\`, and must never share an output directory. After training, compare the same validation loss and fixed questions; the selection rule belongs in the report before training rather than being written after seeing results.

## Standalone Adapter Loading

Create \`finetune/src/load_adapter.py\`:

\`\`\`python
from peft import PeftModel
from transformers import AutoModelForCausalLM, AutoTokenizer
base = AutoModelForCausalLM.from_pretrained("Qwen/Qwen2.5-0.5B-Instruct")
model = PeftModel.from_pretrained(base, "finetune/runs/lora-r4/best-adapter")
tokenizer = AutoTokenizer.from_pretrained("finetune/runs/lora-r4/best-adapter")
print(model.peft_config, len(tokenizer))
\`\`\`

Run \`python -m finetune.src.load_adapter\`; a clean exit confirms that the saved path is complete. The snippet also demonstrates the earlier conclusion: load the base first, then stack the adapter. A missing \`adapter_config.json\` usually means the saved artifact is a training checkpoint rather than the final adapter, so \`save_model\` must be called again. An anomalous trainable ratio, either far too high or exactly zero, calls first for checking \`target_modules\` against actual layer names. If memory is still insufficient, the next chapter's QLoRA loads the base at low bit width; adapters save trainable parameters, but base weights still occupy memory.

## Conclusion

Rank sets adaptation capacity, alpha/r sets the increment scale, dropout suppresses adapter overfitting, and target_modules chooses where the update lands. Larger r does not guarantee better results; the choice should rest on validation loss and fixed questions on the same baseline. The dependence of the adapter on its base also constrains sharing: publishing a result requires the base model ID and tokenizer information, or the usable model cannot be rebuilt.
`;export{e as default};