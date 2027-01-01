var e=`---
title: 推理性能基线：prefill、decode 与 KV cache
date: 2026-09-02
category: ai-basics
summary: 以固定输入与生成参数建立单请求推理基线，拆解 prefill 与 decode 的耗时结构，并核算 KV cache 的显存代价。
tags: [model-inference, performance]
keywords: [推理服务, 首 token 延迟, prefill 与 decode, KV cache, 性能基线]
draft: false
---

微调结束后运行 \`model.generate\` 并得到一段通顺文本，只能证明模型可以完成一次前向计算，不足以说明它适合在线服务。真实请求带有计时、并发与更长的输入，同一模型可能需要数秒才返回第一个 token。缺少可复现的测量记录时，这段时间的构成无从判断，后续优化也无法归因。

训练与推理的目标和成本结构不同。训练在大量样本上反复执行前向与反向传播，通过数分钟到数天的计算调整权重，以损失函数和评测分数衡量结果。推理使用冻结的权重，每个请求只执行一次前向计算，在几十毫秒到数秒内产出回答，评价标准随之转为开始响应的时间、生成速度以及并发下的稳定性。

## 训练与推理的差异

| 维度 | 训练 | 推理 |
|---|---|---|
| 参数 | 不断更新 | 冻结不变 |
| 计算方向 | 前向 + 反向传播 | 只有前向 |
| 时长尺度 | 分钟~天 | 毫秒~秒 |
| 随机性 | dropout 等正则 | 仅可选采样 |
| 评价指标 | loss、评测分数 | 延迟、吞吐、显存 |
| 关心的问题 | 模型是否学会 | 响应多快、能承载多少并发 |

推理阶段的性能是服务的第一属性，与正确性并列。没有基线，任何优化都无法归因：模型换成量化版本、推理引擎换成 vLLM、并发数提高之后，观察到的快慢变化可能来自多个因素的叠加，缺少改前数字时无法判断各自的贡献。

基线的价值在于分离变量。问题、system prompt、生成参数（例如 \`do_sample=False\`）、设备与输入长度都需要固定，唯一变化的是被测对象。记录还应包含模型 ID 与精确版本、输入和生成的 token 数、总耗时、tokens/s、峰值显存、机器与日期，使另一位读者能够复现同一次测量。结果写入 \`reports/inference-baseline.md\`，后续各节的优化实验都以该文件中的提示词和测量脚本作为对照。

## prefill 与 decode 的阶段划分

仅解码器（decoder-only）模型每步只预测一个 token，而一次请求通常包含数百到数千个输入 token。把输入一次性并行处理，再逐个生成后续 token，一次生成因此自然分为两个阶段。

prefill 阶段对整个提示词并行执行前向计算，得到每个位置的隐状态与注意力 Key/Value，并产出第一个新 token。该阶段以矩阵乘为主，受算力约束（compute-bound）。耗时在常见上下文长度下近似随输入长度线性增长，但注意力部分的计算量随长度平方增长，超长提示词的边际成本会明显上升。首 token 延迟（TTFT）主要由该阶段决定，长文档与长提示词变慢的原因集中在这里。

decode 阶段把新 token 追加到序列末尾，再执行一次前向计算得到下一个 token，循环直到遇到结束符或达到 \`max_new_tokens\`。每步只计算一个位置，却要读取全部权重与历史缓存，读取量远大于计算量，因此受显存带宽约束（memory-bound）。在 KV cache 存在时，每步耗时随已生成长度增长缓慢，主要取决于显存带宽与缓存规模；它决定每秒生成的 token 数（tokens/s）。

| 对比 | prefill | decode |
|---|---|---|
| 一次处理 | 整个输入并行 | 每次 1 个新 token |
| 瓶颈 | 算力（compute-bound） | 显存带宽（memory-bound） |
| 决定的指标 | TTFT | tokens/s（TPOT） |
| 随输入长度 | 近似线性增长 | 几乎不变（有 KV cache 时） |
| 用户感受 | 是否立刻有回应 | 回答是否流畅 |

一个输出 128 个 token 的任务，总时间几乎全部花在 decode 上；输出限制在 32 个 token 的短回答，prefill 的占比则明显上升。基线至少应测量这两种输出长度，才能把两个阶段的成本分开观察。

## 延迟指标的分解

用户不直接观测损失函数，他们感知的是五个指标。

| 指标 | 含义 | 由哪段决定 | 用户感受 |
|---|---|---|---|
| **TTFT** | 请求发出到第一个输出 token 的耗时 | prefill | 是否立刻有回应 |
| **TPOT** | 每个输出 token 的平均耗时（= 1 ÷ tokens/s） | decode | 每个字需要等多久 |
| **tokens/s** | 每秒生成的 token 数 | decode | 回答是否流畅 |
| **总延迟** | 请求开始到生成结束 | prefill + decode 之和 | 一次任务需要等多久 |
| **显存峰值** | 服务占用显存的上限 | 权重 + KV cache + 激活 | 能承受多长输入、多少并发 |

这些指标并不独立。总延迟可以近似表示为

$$
T_{\\text{total}} \\approx \\mathrm{TTFT} + (N_{\\text{out}} - 1)\\,\\mathrm{TPOT}
$$

其中 $N_{\\text{out}}$ 为输出 token 数，TPOT 可由 tokens/s 的倒数估计。给定基线中的 TTFT 与 tokens/s，就能预测任意输出长度任务的耗时；改动之后，也可以据此判断变慢的部分落在 prefill 还是 decode。

TTFT 与 tokens/s 描述单个用户的体感，系统能承载多少并发、总吞吐多高，则是容量问题。先量准单请求，系统层面的压测才有可靠的对照。经验上，打标签一类的短输出任务主要由 TTFT 决定体验，长文生成主要由 tokens/s 决定体验；两端都变慢时，才需要分别排查两个阶段。

## KV cache 的显存代价

decode 每生成一个新 token，注意力都要与之前所有位置计算。如果每步都重新计算历史的 Key/Value，第 $n$ 步的代价随 $n$ 增长，整段输出的总成本退化为 $O(n^2)$，生成越长越慢。KV cache 在 prefill 阶段把各层算出的 Key/Value 存入显存，之后每步只追加新 token 的条目，历史部分直接复用，decode 的每步成本因此与已生成长度基本解耦。

代价是显存。缓存规模满足

$$
M_{\\text{KV}} = 2 \\cdot L \\cdot H_{\\text{kv}} \\cdot d_{\\text{head}} \\cdot b \\cdot N_{\\text{tok}}
$$

其中 $L$ 为层数，$H_{\\text{kv}}$ 为 KV 头数，$d_{\\text{head}}$ 为头维度，$b$ 为每元素字节数，$N_{\\text{tok}}$ 为缓存 token 数。以 Qwen2.5-0.5B 为例，24 层、2 个 KV 头、head_dim 为 64、BF16 每元素 2 字节，每 token 需要 $2 \\times 24 \\times 2 \\times 64 \\times 2$ 字节，即 12 KiB；8K 上下文的单请求缓存约 96 MiB，32K 上下文约 384 MiB。长输入与并发各自把这份缓存成倍放大，这是服务端显存耗尽（OOM）最常见的来源。

分组查询注意力（GQA）让多个查询头共享少量 KV 头，Qwen2.5 系列把 KV 头数控制在 2 到 8 个，原因即在于此。量化与 vLLM 的 PagedAttention 也从不同方向处理同一份缓存预算。若要观察缓存收益，可将测量脚本中的 \`use_cache=True\` 改为 \`False\` 重新运行：tokens/s 会随输出变长持续下降，输出越长差距越明显。

## 可复现的基线测量

在已经加载模型与分词器的环境中创建 \`finetune/src/measure_generate.py\`：

\`\`\`python
import time, torch
prompt = "请用三点解释什么是主键。"
ids = torch.tensor([tokenizer.apply_chat_template(
    [{"role":"user","content":prompt}], tokenize=True, add_generation_prompt=True)], device=device)
torch.manual_seed(42); start = time.perf_counter()
with torch.no_grad():
    output = model.generate(ids, max_new_tokens=128, do_sample=False, use_cache=True)
elapsed = time.perf_counter() - start
new_tokens = output.shape[1] - ids.shape[1]
print({"input_tokens": ids.shape[1], "new_tokens": new_tokens,
       "seconds": round(elapsed, 3), "tokens_per_second": round(new_tokens/elapsed, 2)})
\`\`\`

运行四次，丢弃第一次因权重加载或预热造成的异常值，取其余三次的中位数记入 \`reports/inference-baseline.md\`。有 NVIDIA GPU 时，可在另一终端运行 \`nvidia-smi -l 1\` 记录峰值显存；只有 CPU 时则记录内存占用，不填入不存在的显存数据。

随后分别以 32 和 128 个新 token 测量。短输出的耗时中 prefill 占比很高，主要反映 TTFT；长输出的耗时中 decode 占绝对多数，算出的 tokens/s 才代表持续生成速度。首次运行偏慢通常来自权重加载或 GPU 预热，不能计入常态；显存耗尽多由长上下文或并发撑大的 KV cache 引起，仅查看模型文件大小无法判断。这两类现象都需要测量记录才能定位。

## 要点

- 推理与训练的计算结构不同，服务评价以 TTFT、tokens/s、总延迟和显存峰值为主。
- prefill 决定 TTFT，decode 决定生成速度；两者的成本随输入与输出长度分别变化。
- KV cache 以显存换取复用的历史 Key/Value，把 decode 的重复计算从平方级降为与长度近似线性相关。
- 基线测量必须固定提示词、生成参数与设备，并记录足够复现的元数据。
`;export{e as default};