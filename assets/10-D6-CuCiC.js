var e=`---
title: 自回归生成：解码策略与可重复定性评测
date: 2026-09-02
category: ai-basics
summary: 自回归模型逐 token 预测下一个分布，解码参数只改变候选选择方式；可重复的定性评测需要固定输入、记录参数并保留全部输出。
tags: [model-pretraining, text-generation]
keywords: [自回归生成, 温度采样, top-k 采样, top-p 采样, 定性评测]
draft: false
---

训练收敛之后，磁盘上的 checkpoint 与分词器构成生成所需的全部资产。模型把 logits 转换为文本的过程由解码循环逐步完成；文本是否可信，则需要独立的定性评测流程回答。解码参数负责候选选择，评测流程负责提供可比较的证据，两者共同决定模型在交付时的实际表现。

## 训练目标与生成过程的对应关系

decoder-only 语言模型在预训练阶段学习的目标只有一个：给定前缀，输出词表上每个 token 成为下一个 token 的条件概率分布。模型内部没有一次生成整段文本的功能，任何段落都由逐次预测拼接而成。把生成的 token 重新送入输入、逐步推进的过程称为自回归生成（autoregressive generation）。这一限制来自架构与训练目标，与实现取舍无关：训练在每个位置执行下一个 token 预测，因果掩码保证位置 $t$ 只能看到 $t$ 之前的内容；生成阶段只能沿用相同的条件结构。

| 环节 | 训练 | 生成 |
|---|---|---|
| 输入 | 完整文本序列 | 已有前缀（提示词与已生成部分） |
| 预测位置 | 所有位置同时计算 | 只取最后一个位置的 logits |
| 正确答案 | 有：右侧的下一个 token | 没有，只能按策略抽样 |
| 权重 | 反向传播更新 | 冻结，只做前向 |

由此得到两条实现约束。输入超过训练时的 \`context_length\` 时，只保留最近的 \`context_length\` 个 token；更早的前缀未在训练中出现于对应位置，保留只会增加计算量。每生成一个 token 都需要对完整上下文重新执行一次前向传播，序列越长单步开销越大，注意力部分的计算量随长度平方增长。这是 KV cache 等推理优化被引入的直接原因。

## 最小生成循环

将上述过程写为函数：取最后一个位置的 logits，按策略选择下一个 id，追加到输入，重复 \`max_new_tokens\` 次。

\`\`\`python
@torch.no_grad()
def generate(model, ids, max_new_tokens, temperature=1.0, top_k=None):
    model.eval()
    for _ in range(max_new_tokens):
        window = ids[:, -model.context_length:]
        logits = model(window)[:, -1, :]
        if temperature <= 0:
            raise ValueError("temperature must be greater than 0")
        logits = logits / temperature
        if top_k is not None:
            threshold = torch.topk(logits, min(top_k, logits.size(-1))).values[:, -1:]
            logits = logits.masked_fill(logits < threshold, float("-inf"))
        probabilities = torch.softmax(logits, dim=-1)
        next_id = torch.multinomial(probabilities, num_samples=1)
        ids = torch.cat([ids, next_id], dim=1)
    return ids
\`\`\`

循环体包含四步：截取上下文窗口、取出末位 logits、应用解码策略、抽样并拼接。\`torch.multinomial\` 按概率分布进行随机抽样，不对 id 做算术运算。调用之前需要确认模型、分词器与 \`vocab_size\` 来自同一次实验；三者任意错配，输出均不具备解释价值。抽样带有随机性，同一提示词在不同运行中可能得到不同结果，因此评测环节要求固定随机种子，并补充多个种子重复运行。

## 解码策略的风险控制

温度、top-k 与 top-p 只作用于从分布中选取 token 的最后一步。它们不修改权重、不引入新知识、不提高能力上限，用于在两类失败之间确定工作点：确定性策略导致的重复与僵化，以及抽样过度导致的发散与乱码。

温度 $T$ 作用于 softmax 之前的 logits：

$$
P(x_t=i\\mid x_{<t}) = \\frac{\\exp(z_{t,i}/T)}{\\sum_j \\exp(z_{t,j}/T)}
$$

$T<1$ 使分布更尖锐，高概率候选被进一步放大，低概率候选被压低；$T>1$ 使分布更平坦，降低机械重复的概率，同时放大长尾噪声。$T=0$ 对应确定性取最大值，实现中应直接使用 \`argmax\`，设置温度后再宣称贪心解码并不等价。

top-k 保留概率最高的 k 个候选，重新归一化后抽样；k 过大时截断效果接近无截断，k 过小则输出单调。top-p（nucleus sampling）保留累计概率刚达到 p 的最小候选集合，候选数量随分布形态自适应：分布集中时集合较小，分布平坦时集合较大。

| 策略 | 做法 | 控制的风险 | 代价与注意 |
|---|---|---|---|
| Greedy | 总选概率最大的 token | 消除随机性，输出可复现 | 最容易重复与僵化 |
| Temperature | logits 除以温度 T 后归一化 | $T<1$ 压低低概率候选、抑制发散；$T>1$ 抹平分布、减少机械重复 | T 过高会放大噪声，输出发散 |
| Top-k | 只保留概率最高的 k 个候选再抽样 | 剪掉长尾中的离谱候选 | k 太小单调，k 太大约等于未剪 |
| Top-p | 保留累计概率刚达到 p 的最小候选集 | 候选数随上下文自适应：分布集中时少剪、分散时多剪 | 仍需结合温度，不能替代其他设置 |

实现上有两处细节。贪心解码使用 \`argmax\`，不应设置温度后仍称其为贪心解码。top-p 的实现先按概率降序排序、计算累计和、屏蔽累计概率越过 \`p\` 的候选，再把概率映射回原 id 顺序，并至少保留最高概率的 token，避免结果全为负无穷。初学实验可先实现贪心与 top-k，top-p 作为扩展练习；后续脚本采用 temperature 与 top-k 的组合。

## 可重复的定性评测流程

定性评测（qualitative evaluation）在固定提示词上生成文本，并由人工按预定义标签逐条审查，与 loss、困惑度等定量指标互补。验证 loss 是全体 token 上的平均信号：个别位置的严重错误可以被大量普通位置的平均值掩盖。loss 不回答输出是否通顺、是否重复、是否逐字复现训练语料。训练是否收敛由 loss 判断，模型是否可用由生成样例判断。

评测结论只有在可重复时才具备比较意义。固定输入、记录参数、保留全部输出、使用统一标签，四项缺一，两次训练之间的比较就不成立。在 \`eval/prompts.jsonl\` 中固定 8 至 12 条提示词：中文短句、英文、标点与数字、语料领域内的续写，以及至少两条未出现在训练集中的保留提示。不得事后挑选表现最好的输出。

\`\`\`python
from pathlib import Path
import torch
from tokenizers import Tokenizer
from src.model import MiniGPT

torch.manual_seed(42)
device = "cuda" if torch.cuda.is_available() else "cpu"
path = "runs/alice-bpe-v1/checkpoints/best-valid.pt"
checkpoint = torch.load(path, map_location=device, weights_only=True)
cfg = checkpoint["config"]["model"]
tokenizer = Tokenizer.from_file("artifacts/tokenizer.json")
model = MiniGPT(tokenizer.get_vocab_size(), **cfg).to(device)
model.load_state_dict(checkpoint["model_state"])

@torch.no_grad()
def generate(prompt, count=120, temperature=0.8, top_k=40):
    ids = torch.tensor([tokenizer.encode(prompt).ids], dtype=torch.long, device=device)
    model.eval()
    for _ in range(count):
        logits = model(ids[:, -model.context_length:])[:, -1] / temperature
        values, _ = torch.topk(logits, min(top_k, logits.size(-1)))
        logits[logits < values[:, -1:]] = float("-inf")
        ids = torch.cat([ids, torch.multinomial(torch.softmax(logits, -1), 1)], 1)
    return tokenizer.decode(ids[0].tolist())

for prompt in ["Alice was", "The Queen"]:
    print("PROMPT:", prompt)
    print(generate(prompt))
\`\`\`

运行 \`python -m src.generate > reports/generation-raw.txt\` 后打开文件核对：应出现两个 \`PROMPT:\` 标记，所有输出保持原样。\`FileNotFoundError\` 表示 \`best-valid.pt\` 尚未训练完成；\`size mismatch\` 表示分词器、配置或 checkpoint 来自不同实验，不能混用。

记录表按如下结构保存：

| checkpoint | prompt id | seed | 参数 | 输出 | 人工标记 |
|---|---|---|---|---|---|
| best-valid | zh-01 | 42 | temp=0.8, top_k=40 | 原样保存 | 连贯/重复/乱码/疑似记忆 |

同一参数与同一随机种子在相同硬件、相同可复现设置下应产生相同输出；同时至少更换 3 个种子观察采样的稳定性。定性评测不构成严格基准，但能暴露 loss 无法反映的问题。

## 失败定位与处理边界

解码参数属于抽样控制，不承担质量修复的职责。出现坏输出时先分类，再判断问题位于模型、数据还是采样环节。

| 观察到的现象 | 可能原因 | 可验证动作 |
|---|---|---|
| 很快重复一个短句 | 小数据、训练不足或过度贪心 | 比较不同 checkpoint 与 temperature |
| 大量 \`<unk>\` 或乱码 | 分词器或编码不一致 | decode id、核对分词器 hash |
| 与训练文本逐字相同 | 小语料记忆，或提示本身就在训练集中 | 用搜索或哈希确认来源，如实报告 |
| 完全不连贯 | 模型未学到，或数据与标签错位 | 回查 loss、右移标签与 id 范围 |

温度不能作为通用修复手段：它改变抽样分布，无法修正错误的分词器、错位的标签或低质量的训练数据。任何疑似个人信息或受限内容都不能因生成来源而被忽略，处理依据是数据来源与清洗记录，报告中的对应段落不得删除。

## 要点

- 自回归生成的条件结构由训练目标决定，上下文受 \`context_length\` 限制，单步计算量随序列增长。
- 解码参数只改变分布到 token 的映射方式，不改变能力上限。
- 可重复定性评测依赖固定输入、记录参数、保留全部输出与统一标签。
- 坏输出应先归因再处理，温度不承担修复质量问题的职责。
`;export{e as default};