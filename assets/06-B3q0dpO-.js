var e=`---
title: "QLoRA: 4-Bit Quantization with Low-Rank Adaptation"
date: 2026-09-02
category: ai-basics
summary: Explains where quantization error comes from, how NF4 and double quantization work, the hardware requirements of QLoRA, and how to compare memory cost and quality while keeping training settings fixed.
tags: [model-fine-tuning, qlora]
keywords: [QLoRA, quantization, NF4, bitsandbytes, VRAM]
draft: false
---

LoRA reduces trainable parameters from five hundred million to roughly one million, yet training may still fail to start because the base weights must be loaded in full. A 0.5B model at 16-bit occupies about 1 GB, and a 7B model about 14 GB. Insufficient VRAM cannot be resolved by tuning hyperparameters, and adding adapters does not help. QLoRA (Quantized LoRA) stores frozen base weights at 4-bit while keeping a lower-precision gradient path and a higher-precision adapter, so a larger model fits on the same GPU.

## Scope of Quantization

The number of bits used by a floating-point format determines both representable precision and storage cost. Quantization approximates the same weight with fewer bits, trading precision for memory: two weights that were distinct may map to one value, and dequantization returns only an approximation.

QLoRA's 4-bit setting concerns the loading and storage of base weights; training itself does not run in 4-bit. The adapter that receives updates is typically computed in bfloat16 or float16, and backpropagated gradients flow to the adapter, not to quantized weights.

| Weight precision | Bits per parameter | Approx. 7B model | Typical use |
|---|---|---|---|
| float32 | 32 bit | about 28 GB | Pretraining |
| float16 or bfloat16 | 16 bit | about 14 GB | How earlier chapters load LoRA |
| 8-bit | 8 bit | about 7 GB | bitsandbytes quantization |
| 4-bit | 4 bit | about 3.5 GB | How QLoRA loads |

Each halving of precision roughly halves weight memory. The table identifies the situation QLoRA addresses: model size exceeds available VRAM while the task and data do not require a high-precision base.

## NF4 and Double Quantization

NF4 (NormalFloat4) is a 4-bit storage format provided by bitsandbytes whose levels are quantiles of the standard normal distribution, so each interval carries roughly equal probability mass under that distribution. Dense regions of the weight distribution receive finer levels, and tail intervals have larger steps while tail weights are rare, which keeps expected error small. Language-model weights are usually approximately zero-mean normal, and this construction fits that distribution better than uniform quantization.

Double quantization targets an overhead introduced by quantization itself. Blockwise quantization stores scaling factors to dequantize each block; at 32-bit these factors add about 0.5 bit per parameter. Double quantization quantizes the factors to 8-bit and uses larger blocks, reducing the overhead to about 0.127 bit per parameter in the QLoRA paper's configuration.

Compute precision (\`compute_dtype\`) is the precision used in matrix multiplication after dequantization, usually \`bfloat16\` with a fallback to \`float16\` when the GPU cannot support it. NF4, double quantization, and compute precision are engineering choices that reduce error or remove overhead under a given 4-bit storage budget. Acceptance still rests on three checks: whether the pipeline runs, how much memory is saved, and whether quality meets requirements.

## Relationship to LoRA

| | LoRA (previous chapter) | QLoRA (this chapter) |
|---|---|---|
| Base weights | Loaded fully at 16-bit | Stored quantized at 4-bit |
| Trainable parameters | Low-rank adapter (ΔW ≈ BA) | Same low-rank adapter |
| Learning target | Behavior increment | Same behavior increment |
| Main gain | Saves memory for trainable parameters and gradients | Also saves memory holding base weights |
| Extra cost | Adapter depends on the base and cannot be published alone | Quantization error in base weights |

On the benchmarks it evaluates, the QLoRA paper reports that 4-bit quantized fine-tuning matches 16-bit LoRA. The quantized portion is frozen and never updated, while the adapter that learns new behavior retains higher precision; this is the main argument for the method and the hypothesis the comparison is meant to test. Across the spectrum of full fine-tuning, LoRA, and QLoRA, the difference lies in which weights are updated and at what precision they are stored.

| Option | Base weights | Trainable parameters | Memory demand | Suitable case |
|---|---|---|---|---|
| Full fine-tuning | 16-bit | All weights | Highest | Ample data and hardware; overall behavior change |
| LoRA (PEFT) | 16-bit | Low-rank adapter | Medium | Safe choice when one card holds the model |
| QLoRA (PEFT) | 4-bit | Low-rank adapter | Lowest | Model does not fit one card, or a larger base is needed |

## Hardware Requirements and Compatibility

Quantization and dequantization in bitsandbytes execute within the computational graph and rely mainly on NVIDIA CUDA GPU kernels. macOS MPS, pure CPU, and some combinations of Windows and drivers may not support the required operators. On an incompatible device, the problem lies neither in data nor in hyperparameters but in operators that cannot execute, so recording the configuration as not applicable is preferable to installing binary packages of unknown origin to bypass compatibility checks.

Three routes are viable: confirm and record that the setup is not applicable, including device information; continue with 16-bit LoRA or a smaller model when the model fits; or move to a controlled cloud GPU environment when quantized capability is genuinely needed. Diagnosis starts with checking whether CUDA is available and which GPU is present, then whether bfloat16 is supported, which Ampere and newer architectures generally provide.

\`\`\`bash
python -c "import torch; print(torch.cuda.is_available(), torch.cuda.get_device_name(0) if torch.cuda.is_available() else 'NO CUDA')"
pip install bitsandbytes
\`\`\`

When the output is \`NO CUDA\`, the conclusion for this chapter is not applicable, and the continuation is 16-bit LoRA or a cloud GPU.

## Minimal Code Swap

Copy \`train_sft.py\` to \`train_qlora.py\`, replace the model-loading portion, and call \`prepare_model_for_kbit_training\` before creating the trainer:

\`\`\`python
import torch
from peft import LoraConfig, prepare_model_for_kbit_training
from transformers import BitsAndBytesConfig, AutoModelForCausalLM

quant = BitsAndBytesConfig(load_in_4bit=True, bnb_4bit_quant_type="nf4",
    bnb_4bit_use_double_quant=True, bnb_4bit_compute_dtype=torch.bfloat16)
model = AutoModelForCausalLM.from_pretrained(model_id, quantization_config=quant,
    device_map="auto")
model = prepare_model_for_kbit_training(model)
peft = LoraConfig(r=8, lora_alpha=16, lora_dropout=0.05,
    target_modules=["q_proj", "v_proj"], task_type="CAUSAL_LM")
\`\`\`

Change \`output_dir\` to \`finetune/runs/qlora-v1\` and run 5 steps first. If the GPU does not support bfloat16, replace \`torch.bfloat16\` with \`torch.float16\` and record the change in the report; keep data, rank, and learning rate unchanged to avoid introducing unrelated variables.

## Comparing Memory and Quality

The expected result is that validation loss and answers to fixed questions stay close to LoRA, because quantization error is limited and the adapter retains higher precision. If the gap is large, check the configuration first, confirming that the base is really loaded at 4-bit and that \`compute_dtype\` has not been silently downgraded, then consider hardware differences.

The resource ledger uses peak VRAM, recorded during training with \`nvidia-smi\`. The question is whether, on the same GPU, QLoRA changes a model from unrunnable to runnable or enables a larger base. The quality ledger requires controlled variables: data, rank, learning rate, and step count must match the LoRA comparison, or differences cannot be attributed.

When one card holds the model and LoRA baselines already exist, adding QLoRA is usually unnecessary. Every additional variable, whether quantization configuration or compute precision, widens the debugging surface. QLoRA addresses the case where the model does not fit in memory; poor training quality calls for returning to data and hyperparameters. The report can close with a statement of how much peak VRAM QLoRA saved, whether the quality loss is acceptable, and whether the configuration is reproducible on the local machine and why.
`;export{e as default};