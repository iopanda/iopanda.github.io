var e=`---
title: 监督微调：损失范围与训练配置
date: 2026-09-02
category: ai-basics
summary: 说明监督微调的损失计算范围与训练配置，以及如何依据验证集损失区分习得行为与记忆样本。
tags: [model-fine-tuning, sft]
keywords: [监督微调, 交叉熵损失, 梯度累积, 过拟合, LoRA]
draft: false
---

监督微调（supervised fine-tuning，SFT）沿用预训练的自回归目标，区别在于训练语料由通用文本变为经过审核的指令与回答示例。训练在数百条样本上进行时，损失曲线通常持续下降，但下降本身无法区分模型是学会了可迁移的回答方式，还是记住了每条示例的字面内容。区分的依据在于损失在哪些位置计算、由哪些配置控制，以及验证集损失如何随训练变化。

## 训练目标与监督信号

SFT 优化的是序列上每个位置的下一词元交叉熵（cross-entropy）：

$$
\\mathcal{L}=-\\frac{1}{|\\mathcal{T}|}\\sum_{t\\in\\mathcal{T}}\\log p_\\theta(y_t\\mid y_{<t},x)
$$

其中 $\\mathcal{T}$ 为计入损失的位置集合，$y_t$ 是该位置的真实下一词元。样本被拼接为 system、用户问题与标准回答组成的词元序列，标签由输入序列右移一位得到。填充位置不携带监督信息，需以忽略索引 \`-100\` 排除，否则这些空位会被当作普通标签参与训练。

用户问题是否计入损失属于可配置项。TRL 提供 \`assistant_only_loss=True\` 用于对话格式，\`completion_only_loss=True\` 用于 prompt-completion 格式，使损失只落在回答部分；默认情况下整段非填充词元都参与计算。两种方式都只模仿示例中的续写分布，并不向模型注入新知识。损失下降说明模型能够复现示例的回答风格与措辞模式，不说明其内容符合事实。

## 训练配置及其作用

| 配置 | 控制内容 | 本实验取值 |
|---|---|---|
| epoch | 完整遍历训练集的次数 | 1 |
| batch size | 一次前向与反向处理的样本数 | 1 |
| 梯度累积 | 累加多少个小批次的梯度后更新 | 8 |
| 学习率 | 每次更新推动参数的幅度 | \`2e-4\` |

一个 epoch 表示完整遍历一次训练集。小规模数据上增加 epoch 数会迅速提高逐字复现训练样本的能力，因此基线只设置 1 个 epoch。批大小决定每次参数更新所使用的样本数量：批越大，梯度估计越稳定，激活与中间结果的显存占用也越高。梯度累积在多个小批次上累加梯度后再执行一次优化器更新，等价于增大有效批大小，同时把峰值显存维持在单批次的水平。以批大小 1、累积 8 步为例，参数每处理 8 条样本更新一次。

学习率决定每次更新的参数位移幅度。LoRA 训练通常从 \`2e-4\` 量级起步；取值过大时损失震荡甚至发散，取值过小时单个 epoch 内参数几乎不变。上述四项共同决定优化轨迹，缺少任一项都无法复现一次训练。

## 验证损失与泛化证据

训练损失只衡量模型对训练集的拟合程度，其持续下降并不构成泛化能力的证据。验证损失在留出数据上计算，这些样本不参与梯度更新。若模型仅在记忆训练样本，验证损失不会随训练损失同步下降，通常在训练后期趋于停滞或回升，这一模式是过拟合的直接信号。

以固定间隔计算验证损失，并在训练结束时恢复验证损失最低的检查点，是判断模型是否习得可迁移行为的常规做法。验证损失与训练损失同步下降，表明回答方式在未见样本上同样有效；训练损失下降而验证损失回升，则说明优化已转向记忆而非泛化。这一证据有明确边界：验证损失低只说明模型输出与示例的分布一致，不能证明答案事实正确，SFT 也不改变模型的知识边界，幻觉不会因此消失。

## 参数高效微调的选择

是否更新全量参数是训练前的结构性决策。全参数微调需要为每个参数保存梯度与优化器状态，显存需求远高于推理，每个任务还要保存一份完整权重。该方案适合数据量充足、算力充裕且需要显著改变模型行为的场景，主要风险是过拟合与灾难性遗忘。

参数高效微调（parameter-efficient fine-tuning，PEFT）冻结基座权重，仅训练规模很小的低秩适配器（adapter）。可训练参数与优化器状态随之大幅减少，多个任务可以共享同一基座，代价是适应容量有限，复杂行为的改变可能无法完成。在消费级设备上运行监督微调基线时，常以低秩适配（Low-Rank Adaptation，LoRA）作为折中。

## 训练管线与代码

\`SFTTrainer\` 是 TRL 在 Transformers \`Trainer\` 之上的封装，接收模型、数据集、\`TrainingArguments\`、分词器与 LoRA 配置，完成对话模板应用、分词、截断、批次组装、标签构造、梯度累积、优化器更新、学习率调度、验证与检查点保存。它不判断答案是否正确，也不选择数据与超参数。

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

不同架构的注意力投影层命名不一致，运行前需对照模型卡确认 \`target_modules\` 与 \`q_proj\`、\`v_proj\` 一致。日志应同时出现训练损失与验证损失；若验证损失缺失，应检查验证集路径与文件是否为空。逐项核对损失下降趋势、按步生成的检查点以及可训练参数数量，后者应当只对应适配器部分。

## 结果核对与报告

先用少量步骤确认流程正确，再执行完整训练。报告应记录训练损失与验证损失、运行时间、设备与可训练参数数，并用一组固定问题比较微调前后的输出，将两组结果并列保存。若出现训练损失极低而验证损失回升，应优先考虑过拟合，而非增加训练轮数。显存不足时可采用下一章的 QLoRA，而不是截断全部样本。验证损失正常但回答仍有错误时，应回到数据审核与基线比较，不应把 SFT 作为事实正确性的保证。
`;export{e as default};