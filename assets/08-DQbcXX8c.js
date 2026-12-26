var e=`---
title: 仅解码器 Transformer：因果注意力与深层稳定结构
date: 2026-09-02
category: ai-basics
summary: 仅解码器 Transformer 以因果掩码限制每个位置只访问历史，并用残差连接与层归一化维持深层训练的数值稳定；因果性应由单点扰动测试验证。
tags: [model-pretraining, transformer]
keywords: [仅解码器架构, 因果掩码, 自注意力, 残差连接, 层归一化]
draft: false
---

数据管道提供了成批的 \`(x, y)\`，模型部分的任务是构造一个仅解码器（decoder-only）Transformer，使其在每个位置输出词表上的分数。实现之前需要确定三项结构约束：模型不含独立编码器与交叉注意力，注意力必须屏蔽未来位置，残差连接与层归一化承担深层网络的梯度与尺度控制。

## 仅解码器架构的适用范围与数据流

解码器 Transformer 只保留解码器一侧：输入是前文 token 序列，输出是每个位置对下一个 token 的未归一化分数。它没有独立编码器，也没有交叉注意力，全部注意力都发生在输入序列内部，因此推理时可以逐 token 自回归生成。

| 维度 | 说明 |
|---|---|
| 目标匹配 | 预训练任务为“依据前文预测下一个 token”，每个位置的输出恰好对应一个预测目标，无需额外设计掩码语言模型目标 |
| 训练与生成同构 | 训练阶段依据历史预测未来，生成阶段依据已写出的历史预测下一个 token，两者条件结构一致 |
| 工程生态 | GPT 系列与 Llama、Mistral、Qwen 等主流开源模型均为仅解码器结构，算子与训练经验可以直接复用 |

数据流如下：

\`\`\`mermaid
flowchart LR
    A[token ids: B × T] --> B[token embedding]
    B --> C[加位置 embedding]
    C --> D[N 个 decoder blocks]
    D --> E[LayerNorm]
    E --> F[Linear head]
    F --> G[logits: B × T × V]
\`\`\`

\`B\` 为批大小，\`T\` 为上下文长度，\`V\` 为词表大小。\`logits\` 是未归一化分数而非 token id：训练时交给交叉熵，生成时才转换为概率并采样。

本章配置为 \`vocab_size=2000\`、\`context_length=128\`、\`d_model=128\`、\`n_heads=4\`、\`n_layers=4\`。配置必须满足 \`d_model % n_heads == 0\`，否则无法把 128 维表示均分为 4 个头，每头维度 \`head_dim = 32\`。

## 因果掩码与注意力的信息流

自注意力先计算位置间的相似度，经 softmax 归一后对值向量加权求和：

$$
\\mathrm{Attention}(Q,K,V)=\\mathrm{softmax}\\left(\\frac{QK^\\top}{\\sqrt{d_k}}+M\\right)V
$$

其中 $d_k$ 为单头维度，$M$ 为掩码矩阵：允许访问的位置取 0，禁止访问的位置取负无穷。不加掩码时，位置 3 可以读取位置 1 与位置 10，注意力是双向的。对编码任务这是优势，对下一词预测则构成信息泄漏：位置 3 在预测位置 4 时若能看到位置 4 的 token，最优策略是复制答案，损失会降到接近零，而生成阶段并不存在该 token。

训练与生成的不对称使问题更严重。训练时整段文本都在，未来真实存在；生成时未来尚未产生。允许训练期访问未来，模型学到的是依赖未来 token 的捷径，验证损失可以很低，生成结果却无法复现。

删除标签不能消除泄漏。标签只是损失函数的比较目标，删除某位置的标签仅使该位置不计入损失，输入中的未来 token 仍会通过注意力传播到较早位置。

因果掩码的实现是在 softmax 之前屏蔽上三角：

\`\`\`python
mask = torch.tril(torch.ones(T, T, dtype=torch.bool, device=x.device))
scores = scores.masked_fill(~mask, float("-inf"))
weights = torch.softmax(scores, dim=-1)
\`\`\`

\`exp(-inf)\` 为 0，被屏蔽位置权重为零，可见位置权重之和仍为 1。两个常见错误：在 softmax 之后再把权重置零，会使剩余权重不再归一，输出尺度失真；把 mask 当成普通张量而非 buffer，则它不会随 \`.to(device)\` 迁移，也可能被优化器当作参数更新。

## 残差连接与层归一化

LayerNorm 对每个 token 在通道维上计算均值与方差，将表示归一化为零均值、单位方差，再施加可学习的缩放 $\\gamma$ 与偏移 $\\beta$。它不依赖批次统计，适合变长序列与单样本推理，也不需要像 BatchNorm 那样维护运行统计量。

Transformer 堆叠数十层后，激活尺度会随深度漂移，方差可能不断放大，而注意力中的 softmax 对输入尺度高度敏感。尺度失控时，学习率调大导致发散，调小则几乎没有有效更新，浅层可用的配置在加深后失效。

残差连接处理梯度传播。反向传播需要穿过所有层做连乘，深层网络的梯度可能指数级衰减或爆炸。残差分支将子层输出加到输入上，形式为 \`x + 子层(x)\`，其中恒等项的导数为 1，为梯度提供了一条不受深度影响的直通路径。

现代语言模型普遍采用 pre-norm 布局：先归一化，再进入子层，残差加在子层输出上。其梯度路径比 post-norm 更稳定，GPT-2 及之后的模型普遍采用该布局。

\`\`\`python
import math
import torch
from torch import nn

class CausalSelfAttention(nn.Module):
    def __init__(self, d_model: int, n_heads: int, context_length: int):
        super().__init__()
        assert d_model % n_heads == 0
        self.n_heads = n_heads
        self.head_dim = d_model // n_heads
        self.qkv = nn.Linear(d_model, 3 * d_model)
        self.proj = nn.Linear(d_model, d_model)
        self.register_buffer("mask", torch.tril(torch.ones(context_length, context_length, dtype=torch.bool)))

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        batch, steps, channels = x.shape
        q, k, v = self.qkv(x).chunk(3, dim=-1)

        def split_heads(t):
            return t.view(batch, steps, self.n_heads, self.head_dim).transpose(1, 2)

        q, k, v = map(split_heads, (q, k, v))
        scores = q @ k.transpose(-2, -1) / math.sqrt(self.head_dim)
        scores = scores.masked_fill(~self.mask[:steps, :steps], float("-inf"))
        weights = torch.softmax(scores, dim=-1)
        out = weights @ v
        out = out.transpose(1, 2).contiguous().view(batch, steps, channels)
        return self.proj(out)

class Block(nn.Module):
    def __init__(self, d_model, n_heads, context_length, mlp_ratio=4):
        super().__init__()
        self.norm1 = nn.LayerNorm(d_model)
        self.attn = CausalSelfAttention(d_model, n_heads, context_length)
        self.norm2 = nn.LayerNorm(d_model)
        self.mlp = nn.Sequential(nn.Linear(d_model, mlp_ratio * d_model), nn.GELU(), nn.Linear(mlp_ratio * d_model, d_model))

    def forward(self, x):
        x = x + self.attn(self.norm1(x))
        return x + self.mlp(self.norm2(x))
\`\`\`

每个 Block 的输入输出形状保持 \`[B, T, d_model]\`，这是残差相加所要求的结构不变量。MLP 对每个 token 独立进行非线性变换，注意力负责跨位置交换信息，两类子层承担不同的计算。

## MiniGPT 的组装与前向传播

\`token_embedding\` 将 token id 映射为可学习向量，\`position_embedding\` 为每个位置提供可学习向量，\`head\` 将最终表示投影回词表大小。位置嵌入不可省略：自注意力对位置置换不变，缺少位置信息时，模型无法区分“猫吃鱼”与“鱼吃猫”。

\`\`\`python
class MiniGPT(nn.Module):
    def __init__(self, vocab_size, context_length, d_model=128, n_heads=4, n_layers=4):
        super().__init__()
        self.context_length = context_length
        self.token_embedding = nn.Embedding(vocab_size, d_model)
        self.position_embedding = nn.Embedding(context_length, d_model)
        self.blocks = nn.Sequential(*[Block(d_model, n_heads, context_length) for _ in range(n_layers)])
        self.norm = nn.LayerNorm(d_model)
        self.head = nn.Linear(d_model, vocab_size, bias=False)

    def forward(self, ids):
        _, steps = ids.shape
        if steps > self.context_length:
            raise ValueError("输入超过 context_length")
        positions = torch.arange(steps, device=ids.device)
        x = self.token_embedding(ids) + self.position_embedding(positions)
        return self.head(self.norm(self.blocks(x)))
\`\`\`

\`forward\` 不含 softmax。训练时由 \`CrossEntropyLoss\` 内部执行 \`log_softmax\`，数值更稳定；推理需要概率分布时再显式调用 softmax。

## 因果性的扰动验证

模型是输入的确定性函数。因果掩码正确时，仅修改序列最后一个 token，前面所有位置的 logits 必须保持不变。该测试比形状检查更直接地验证信息流约束。

\`\`\`python
if __name__ == "__main__":
    torch.manual_seed(42)
    model = MiniGPT(vocab_size=2000, context_length=128)
    ids = torch.randint(0, 2000, (2, 8))

    changed = ids.clone()
    changed[0, -1] = (changed[0, -1] + 1) % 2000

    model.eval()
    first = model(ids)
    second = model(changed)
    print("logits shape:", first.shape)
    print("earlier-position max difference:", (first[:, :-1] - second[:, :-1]).abs().max().item())
    print("parameters:", sum(p.numel() for p in model.parameters()))
\`\`\`

输出形状应为 \`torch.Size([2, 8, 2000])\`，前七个位置的最大差异应为 \`0.0\`，个别设备可能出现 \`1e-7\` 量级的浮点误差。若差异显著大于 \`1e-6\`，训练不应开始：检查 \`masked_fill\` 是否在 softmax 之前执行，以及掩码是否切片为 \`[:steps, :steps]\`。

训练集上损失下降不能证明掩码正确。完整文本输入时模型仍可借助未来 token 降低损失，因果性必须依靠上述单点扰动测试证明。当前的模型仍是预测下一 token 的基础模型，距离指令助手还需要指令微调与偏好对齐。
`;export{e as default};