var e=`---
title: LoRA：低秩适配的机制与参数配置
date: 2026-09-02
category: ai-basics
summary: 从显存与存储成本出发，解释低秩增量的分解原理、rank 等参数的作用，以及适配器的核对、对照实验与独立加载方法。
tags: [model-fine-tuning, lora]
keywords: [LoRA, 低秩分解, 参数高效微调, 适配器, 灾难性遗忘]
draft: false
---

LoRA 将可训练参数限制为两个低秩矩阵，在保持基座权重冻结的前提下完成行为调整。配置中 rank、alpha、dropout 与 target_modules 的取值并非经验约定，各自对应可解释的设计变量。以下从全量微调的成本结构出发，说明低秩增量的来源、参数含义、注入层的核对方式，以及适配器如何独立加载。

## 全量微调的成本结构

0.5B 模型约有五亿个参数。全量微调时，除权重本身外，每个参数还需保存梯度与优化器状态；Adam 为每个参数维护一阶与二阶矩。训练态显存常达到权重占用的数倍，0.5B 模型在消费级显卡上已显吃力，更大模型的需求成比例增长。冻结基座后，训练态显存只包含权重与少量适配器参数，差距可达一个数量级。

存储成本同样显著。一次全量微调产出一份完整权重副本，规模可达十几 GB；LoRA 适配器通常只有几十 MB，同一目录可以保存多个版本。为数据库助教、Python 助教、写作助手分别保存完整模型并不经济，共享一个冻结基座、每个任务挂载一个适配器，切换时只需更换加载路径。改动全部参数也更易过拟合，并可能冲掉基座已有的能力。

| 对比项 | 全参数微调 | PEFT（如 LoRA） |
|---|---|---|
| 更新范围 | 全部模型权重 | 少量新增低秩矩阵 |
| 显存与存储 | 梯度与优化器状态庞大，每份副本一套完整权重 | 基座冻结，仅保存几十 MB 的适配器 |
| 多版本并存 | 每领域一份完整副本，成本高 | 同一基座挂多个适配器，按路径切换 |
| 适用场景 | 数据量大、算力足、需要大幅改变行为 | 消费级设备、快速实验、多版本并存 |
| 主要风险 | 过拟合、灾难性遗忘 | 容量有限，复杂行为可能无法学会 |

后两行需要认真对待。LoRA 把可训练参数压缩到很小，代价是适应容量受限；它适合在已有能力之上调整输出倾向，不适合从零教会基座完全不具备的能力。

## 低秩增量的分解

微调通常是在预训练权重上做小幅修正，而非重新学习语言。LoRA 论文（Hu et al., 2021）观察到，全量微调学到的增量 ΔW 往往具有较低的内在秩（intrinsic rank）：矩阵的维度很大，有效的独立变化方向却很少。若 ΔW 的秩不超过 r，则可分解为两个瘦矩阵的乘积：

$$
\\Delta W = BA
$$

其中 $B\\in\\mathbb{R}^{d\\times r}$，$A\\in\\mathbb{R}^{r\\times d}$，参数量由 $d^{2}$ 降为 $2dr$。当 $r$ 远小于 $d$ 时，全量参数随 $d$ 平方增长，低秩参数随 $d$ 线性增长，压缩倍数约为 $d/(2r)$；以 $d=4096$、$r=8$ 计算，压缩倍数约为 256。

前向计算由 $h=Wx$ 变为：

$$
h=Wx+\\frac{\\alpha}{r}BAx
$$

其中 $W$ 冻结，$BA$ 提供增量。初始化时 $B$ 置零，使增量从零开始，插入适配器不会令模型行为突变。适配器保存的是 ΔW 的分解而非完整权重，必须与同一基座（相同架构与分词器）配对；报告需同时记录基座模型 ID 与适配器路径，只给出适配器链接无法复现结果。

## 关键参数的作用

| 参数 | 控制内容 | 含义 | 本实验取值 |
|---|---|---|---|
| \`r\` | 低秩分解的中间维度，即 ΔW 的秩上限 | 决定适应容量，增大时表达力与显存同步增加 | 4 与 16 对比 |
| \`lora_alpha\` | 增量的缩放系数，实际生效的是 \`alpha / r\` | 放大或缩小 BA 的数值 | 8 与 32 |
| \`lora_dropout\` | 训练时进入适配器的激活被随机置零的比例 | 适配器的正则项，推理时关闭 | 0.05 |
| \`target_modules\` | 注入 LoRA 的层 | 决定修改哪些投影，层名随架构变化 | \`["q_proj","v_proj"]\` |

真正乘到增量上的因子是 \`alpha / r\`，而非 alpha 本身。r=4、alpha=8 与 r=16、alpha=32 的缩放因子均为 2，保持该比值不变时，r 成为唯一变量，这正是对照实验成立的前提。dropout 仅在训练阶段生效，随机丢弃部分进入适配器的激活以抑制对训练样本的记忆；推理阶段自动关闭，配合 \`do_sample=False\`，同一配置产生确定输出。

\`target_modules\` 决定可训练参数的数量与分布。注入层越多、r 越大，参数越多。\`q_proj\` 与 \`v_proj\` 覆盖注意力的查询与值投影，是行为修正中较敏感的位置；不同架构的层命名不同，例如 GPT-NeoX 使用合并层 \`query_key_value\`，直接照抄会触发模块缺失错误，或注入到并非预期的位置。

## 目标模块核对与对照实验

注入层应在模型结构中核对，而非依据名称推测：

\`\`\`bash
python -c "from transformers import AutoModelForCausalLM as A; m=A.from_pretrained('Qwen/Qwen2.5-0.5B-Instruct'); print([n for n,_ in m.named_modules() if n.endswith('q_proj') or n.endswith('v_proj')][:8])"
\`\`\`

输出与 \`LoraConfig\` 中的 \`target_modules\` 对照，名称不一致时修改配置，而非修改模型结构。随后复制上一章的 \`train_sft.py\` 为 \`train_lora_compare.py\`，保持数据、随机种子、步数、学习率与评测问题不变，仅替换两套配置：

\`\`\`python
small = LoraConfig(r=4, lora_alpha=8, lora_dropout=0.05,
    target_modules=["q_proj", "v_proj"], task_type="CAUSAL_LM")
large = LoraConfig(r=16, lora_alpha=32, lora_dropout=0.05,
    target_modules=["q_proj", "v_proj"], task_type="CAUSAL_LM")
\`\`\`

创建适配器后立即统计可训练参数比例：

\`\`\`python
trainable = sum(p.numel() for p in trainer.model.parameters() if p.requires_grad)
total = sum(p.numel() for p in trainer.model.parameters())
print(f"trainable={trainable:,}/{total:,} ({100*trainable/total:.3f}%)")
\`\`\`

可训练参数只占极小比例，通常远低于 1%，r=16 的比例约为 r=4 的四倍。该数值是 LoRA 节省参数量的直接证据。两组实验必须写入不同目录，即 \`runs/lora-r4\` 与 \`runs/lora-r16\`，不得共用输出目录。训练后以相同的验证损失与固定问题比较，并事先将选择规则写入报告，而非看到结果再补充理由。

## 适配器独立加载

创建 \`finetune/src/load_adapter.py\`：

\`\`\`python
from peft import PeftModel
from transformers import AutoModelForCausalLM, AutoTokenizer
base = AutoModelForCausalLM.from_pretrained("Qwen/Qwen2.5-0.5B-Instruct")
model = PeftModel.from_pretrained(base, "finetune/runs/lora-r4/best-adapter")
tokenizer = AutoTokenizer.from_pretrained("finetune/runs/lora-r4/best-adapter")
print(model.peft_config, len(tokenizer))
\`\`\`

执行 \`python -m finetune.src.load_adapter\`，无报错方说明保存路径完整。这段代码也验证了前述结论：先加载基座，再叠加适配器。\`adapter_config.json\` 缺失通常意味着保存的是训练检查点而非最终适配器，需重新调用 \`save_model\`。可训练参数比例异常，例如过高或为零，应先核对 \`target_modules\` 与模型实际层名。显存仍然不足时，下一章的 QLoRA 以低比特加载基座；适配器节省的是可训练参数，基座权重仍占用显存。

## 结论

r 决定适应容量，alpha/r 决定增量缩放，dropout 抑制适配器过拟合，target_modules 决定修改位置。r 增大并不必然带来更好的结果，是否更优应由相同基线上的验证损失与固定问题判断。适配器依赖基座这一约束同时决定了发布方式：共享结果时需提供基座模型 ID 与分词器信息，否则无法重建可用模型。
`;export{e as default};