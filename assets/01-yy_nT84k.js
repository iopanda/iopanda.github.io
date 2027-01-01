var e=`---
title: 预训练目标与实验契约
date: 2026-09-02
category: ai-basics
summary: 说明自回归预训练的目标、规模层级与实验契约的构成，并给出环境基线和成本控制顺序。
tags: [model-pretraining]
keywords: [预训练, 自回归语言模型, 基础模型, 实验契约, 训练预算]
draft: false
---

预训练（pretraining）使用大规模无标注文本，让模型学习根据前文预测下一个词元（token）。产物是基础模型（foundation model），它编码了语言的统计规律与部分通用知识，但尚未针对具体任务优化。指令微调（SFT）与偏好对齐（如 RLHF、DPO）属于后续阶段，完成后模型才具备助手形态。

语言建模与指令遵循需要分开考虑。本单元限定于教学规模的 Mini GPT，目标是复现从原始文本到生成与评测的完整链路，而非与商业大模型比较能力。实现之前应先固定训练对象、数据、预算与成功标准。

## 预训练的自回归目标

给定词元序列 $x_1,\\dots,x_N$，自回归语言模型在每个位置预测下一个词元，训练目标为交叉熵损失：

$$
\\mathcal{L}(\\theta)=-\\frac{1}{N}\\sum_{i=1}^{N}\\log p_\\theta(x_{i+1}\\mid x_{\\le i})
$$

其中 $\\theta$ 为参数，$N$ 为词元数。损失下降表示模型更准确地预测训练分布，不能单独证明泛化、指令遵循或安全性。验证损失（validation loss）在固定且不参与参数更新的数据上计算，比单次生成更适合作为首个量化标准；单次生成受提示词、采样温度与随机种子影响，容易把偶然产物误读为能力。

预训练目标只约束条件概率，不包含任务偏好与安全约束。扩展定律（scaling laws）描述参数、数据与计算量之间的经验关系，不能替代对效率、数据质量与下游表现的评估。

## 规模层级与完整链路

不同层级的训练目标对应不同的工程要求，边界需要明确：

| 层次 | 典型规模 | 本单元要求 |
|---|---|---|
| 教学 Mini GPT | 百万级参数、MB 到 GB 文本、单卡或 CPU | 必做，可完整复现 |
| 开源小模型 | 亿级参数、数十 GB 数据、多卡可选 | 了解训练计划与成本 |
| 通用基础模型 | 70 亿以上参数、TB 级数据、大规模集群 | 理解工程方法，不要求个人训练 |

第一层是唯一要求动手完成的部分，但链路结构不因规模缩小而改变：

\`\`\`mermaid
flowchart LR
    A[文本数据] --> B[Tokenizer]
    B --> C[DataLoader]
    C --> D[Decoder-only Transformer]
    D --> E[训练循环]
    E --> F[Checkpoint]
    F --> G[生成与评测]
\`\`\`

该链路与大规模训练同构，差异集中在数据量、参数量、硬件与工程复杂度。教学实现是简化版，但不能因此跳过分词、批处理、检查点、评测与配置记录。所有操作应在同一个空项目目录内完成，每引入一个文件就创建并运行对应代码，最终形成可训练、可生成的项目。

## 实验契约与范围控制

训练实验的主要风险是事后解释：运行结束宣称成功，却说不清数据、步数与判定依据。实验卡（experiment card）在训练前固定这些问题：

| 项目 | 示例 |
|---|---|
| 数据集 | Shakespeare 字符级文本，或已获许可的公开语料 |
| 任务 | 根据前文生成后续字符或词元 |
| 模型 | 4 层 decoder、128 维隐藏状态、4 个注意力头 |
| 硬件 | 本地 CPU 或单张 GPU |
| 预算 | 训练不超过 2 小时，显存不超过可用上限 |
| 指标 | 验证损失下降；固定提示词产生可读输出 |

契约中的指标必须可验收。“输出类似某商业产品”不是可检查标准；验证损失曲线、固定提示词下的确定性输出和已知失败案例都可复核。非目标也需写明：完整 RLHF 流程、千卡级集群、商业语料采购与互联网规模数据治理不在本单元范围。

## 环境与配置基线

项目应从一个空目录开始，先确认 Python 3.11 或更高版本，再建立目录结构与虚拟环境：

\`\`\`bash
python --version
mkdir minigpt-course
cd minigpt-course
python -m venv .venv
mkdir -p data/raw data/processed data/tokenized artifacts src configs runs reports eval
\`\`\`

激活虚拟环境，提示符出现 \`(.venv)\` 表示激活成功：

\`\`\`bash
# macOS / Linux
source .venv/bin/activate
# Windows PowerShell，只执行这一行
.venv\\Scripts\\Activate.ps1
\`\`\`

安装本阶段所需的最小依赖，并通过导入检查验证安装结果：

\`\`\`bash
python -m pip install --upgrade pip
pip install torch tokenizers pyyaml numpy
python -c "import torch, tokenizers, yaml; print('torch=', torch.__version__); print('device=', 'cuda' if torch.cuda.is_available() else 'cpu')"
\`\`\`

输出 \`cpu\` 表示当前使用 CPU，属于设备选择的正常结果。没有 GPU 也能完成本链路，只是训练更慢，流程不需要因此删减。

配置写入 \`configs/minigpt.yaml\`。YAML 的缩进属于语法，只使用空格：

\`\`\`yaml
seed: 42
run_name: alice-bpe-v1
data_dir: data
tokenizer_path: artifacts/tokenizer.json
model:
  context_length: 128
  d_model: 128
  n_heads: 4
  n_layers: 4
training:
  batch_size: 16
  learning_rate: 0.0003
  max_steps: 1000
  eval_every: 100
  checkpoint_every: 250
\`\`\`

## 成本结构与放大顺序

参数量、上下文长度与数据量以不同方式放大成本。参数量翻倍，单步前向与反向计算量近似翻倍；上下文长度增加，自注意力开销按长度平方增长；数据量增加，在批量与轮次固定时训练时长线性增长。这些关系决定了放大的顺序：先在极小模型与极小语料上验证整条链路，再逐步增加参数、上下文与数据，避免在代码尚未验证时启动长时间运行。

每次运行需要保存随机种子、配置、数据版本与依赖版本。缺少这些记录，“看起来成功”的结果很快不可复现。判断一次实验是否真正成立，可以用一段话同时说明算力开销、产物位置与成功依据；无法说明时，运行只是在消耗硬件时间。
`;export{e as default};