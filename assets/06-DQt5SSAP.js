var e=`---
title: QLoRA：4-bit 量化与低秩适配
date: 2026-09-02
category: ai-basics
summary: 说明量化误差的来源、NF4 与双重量化的作用、QLoRA 的硬件前提，以及在不改变训练配置的前提下比较显存与质量的步骤。
tags: [model-fine-tuning, qlora]
keywords: [QLoRA, 量化, NF4, bitsandbytes, 显存]
draft: false
---

LoRA 把可训练参数从五亿压缩到约一百万，但训练仍可能无法启动：基座权重必须完整加载，0.5B 模型以 16-bit 存放约占 1 GB，7B 模型约占 14 GB。显存不足无法通过调整超参数解决，增加适配器数量也无济于事。QLoRA（Quantized LoRA）将冻结的基座权重以 4-bit 存放，同时保留较低精度的梯度与较高精度的适配器，使同一张显卡能够容纳更大模型。

## 量化的作用与范围

浮点数使用的位数决定可表示的精度与存储开销。量化（quantization）用更少的位近似表示同一权重，以精度损失换取显存下降：原本不同的两个权重可能映射到同一数值，反量化得到的也只是近似值。

QLoRA 的 4-bit 针对基座权重的加载与存放，训练过程本身并不在 4-bit 下完成。参与更新的适配器通常以 bfloat16 或 float16 计算，反向传播的梯度只流向适配器，不流向被量化的权重。

| 权重精度 | 每参数字节/位数 | 7B 模型约需 | 典型用途 |
|---|---|---|---|
| float32 | 32 bit | 约 28 GB | 预训练 |
| float16 或 bfloat16 | 16 bit | 约 14 GB | 前两章的 LoRA 加载方式 |
| 8-bit | 8 bit | 约 7 GB | bitsandbytes 量化 |
| 4-bit | 4 bit | 约 3.5 GB | QLoRA 的加载方式 |

精度每降低一半，权重占用的显存大致减半。该表格说明了 QLoRA 适用的场景：模型规模超出可用显存，而训练数据与任务本身不需要高精度基座。

## NF4 与双重量化

NF4（NormalFloat4）是 bitsandbytes 提供的 4-bit 存储格式，其量化级别取自标准正态分布的分位数（quantile），使每个区间在正态分布下具有相近的概率质量。权重密集的区域得到更细的分级，尾部区间的步长较大，而尾部权重本身出现概率低，因此整体期望误差较小。语言模型权重通常近似零均值正态分布，这一构造比均匀量化更贴合其分布。

双重量化（double quantization）针对量化自身带来的开销。分块量化需要为每个块保存缩放因子，以便反量化；这些因子若以 32-bit 保存，会在每参数上额外分摊约 0.5 bit。双重量化将缩放因子再量化为 8-bit，并采用更大的分块，在 QLoRA 论文的设置下使该开销降至每参数约 0.127 bit。

计算精度（compute_dtype）是反量化之后参与矩阵乘法的精度，通常设为 \`bfloat16\`，GPU 不支持时才退回 \`float16\`。NF4、双重量化与计算精度都属于在给定 4-bit 存储下降低误差或消除额外开销的工程选择。验收标准仍是三项：流程能否运行、节省多少显存、结果是否满足质量要求。

## 与 LoRA 的关系

| | LoRA（上一章） | QLoRA（本章） |
|---|---|---|
| 基座权重 | 16-bit 完整加载 | 4-bit 量化存放 |
| 可训练参数 | 低秩适配器（ΔW ≈ BA） | 低秩适配器（相同） |
| 学习目标 | 行为增量 | 行为增量（相同） |
| 主要收益 | 节省可训练参数与梯度的显存 | 进一步节省基座权重的存放开销 |
| 额外代价 | 适配器依赖基座，无法单独发布 | 基座权重引入量化误差 |

QLoRA 论文在评测的基准上报告，4-bit 量化微调的质量与 16-bit LoRA 相当。被量化的是冻结且不再更新的权重，学习新行为的适配器保持较高精度，这构成该方法成立的主要依据，也是比较实验需要检验的假设。在方法谱系上，全参数微调、LoRA 与 QLoRA 的差别集中在哪些权重更新、以何种精度存放。

| 方案 | 基座权重 | 可训练参数 | 显存需求 | 适用场景 |
|---|---|---|---|---|
| 全参数微调 | 16-bit | 全部权重 | 最高 | 数据充足、硬件充裕、需要改变整体行为 |
| LoRA（PEFT） | 16-bit | 低秩适配器 | 中 | 单卡能容纳模型时的稳妥选择 |
| QLoRA（PEFT） | 4-bit | 低秩适配器 | 最低 | 模型无法装入单卡，或需要更大的基座 |

## 硬件前提与兼容性

bitsandbytes 的量化与反量化在计算图中执行，主要依赖 NVIDIA CUDA 的 GPU 内核。macOS 的 MPS、纯 CPU 以及部分 Windows 与驱动组合可能不支持相关算子。设备不兼容时，问题不在数据或超参数，而在算子本身无法执行，因此正确做法是将不适用记为结论，而非安装来源不明的二进制包绕过兼容性检查。

可行的处理路径有三条：确认不适用并记录设备信息；模型能够容纳时继续使用 16-bit LoRA，或改用更小的模型；确实需要量化能力时，改用受控的云 GPU 环境。诊断顺序为先检查 CUDA 是否可用与显卡型号，再确认是否支持 bfloat16；Ampere 架构及更新的显卡通常支持 bfloat16。

\`\`\`bash
python -c "import torch; print(torch.cuda.is_available(), torch.cuda.get_device_name(0) if torch.cuda.is_available() else 'NO CUDA')"
pip install bitsandbytes
\`\`\`

输出 \`NO CUDA\` 时，本章的结论应为不适用，继续使用 LoRA 或迁移到云 GPU。

## 最小代码替换

复制 \`train_sft.py\` 为 \`train_qlora.py\`，替换模型加载部分，并在创建训练器之前调用 \`prepare_model_for_kbit_training\`：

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

将 \`output_dir\` 改为 \`finetune/runs/qlora-v1\` 后先运行 5 步。GPU 不支持 bfloat16 时，将 \`torch.bfloat16\` 替换为 \`torch.float16\`，并在报告中记录该改动；数据、rank 与学习率保持不变，以免引入无关变量。

## 显存与质量的比较方法

预期结果是验证损失与固定问题的输出接近 LoRA，因为量化误差有限而适配器保持较高精度。若差距明显，应先检查配置，确认基座确实以 4-bit 加载、\`compute_dtype\` 未被回退，再考虑硬件差异。

资源账以峰值显存为指标，可用 \`nvidia-smi\` 记录训练期间的峰值，关注的问题是同一张显卡上 QLoRA 是否使原本无法运行的模型得以运行，或允许换用更大的基座。质量账要求变量受控：与 LoRA 比较时，数据、rank、学习率与步数必须一致，否则差异无法归因。

单卡能够容纳模型且已有 LoRA 基线时，引入 QLoRA 通常不必要。每增加一个变量，无论是量化配置还是计算精度，排错范围都会扩大。QLoRA 解决的是模型装不进显存的问题，训练质量不佳应先回到数据与超参数。报告结尾可给出如下结论：QLoRA 节省了多少峰值显存，质量损失是否在可接受范围内，该配置在本机是否可复现及其原因。
`;export{e as default};