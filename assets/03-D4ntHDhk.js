var e=`---
title: Hugging Face 训练栈的接线验收：模板、分词与组件分工
date: 2026-09-02
category: ai-basics
summary: 说明 JSONL 对话数据如何经 chat template 与分词器变成 token，比较训练栈各组件的职责与参数预算，并给出一次不训练的管线验收脚本与常见报错的处理。
tags: [model-fine-tuning, hugging-face]
keywords: [聊天模板, 分词器, 训练器, 参数高效微调, 数据管道]
draft: false
---

上一章交付的 JSONL 数据可被人阅读，模型只接受 tokenizer 产生的整数 id。这段转换若接错，损失仍会下降，检查点仍会生成，但那是基于错误输入算出的正确结果，模型没有学到目标行为。等到发现时，数小时的训练已经耗尽。

本阶段不训练模型，只验证一条管线是否接通：JSONL 对话样本经 chat template 渲染为文本，再经分词器变为 token id，最终送入因果语言模型。验收标准是可见的渲染文本与 token 数量，而不是损失曲线。

## 从 JSONL 到 token 的管线

计算机无法直接处理汉字或角色名。tokenizer 按模型训练时相同的规则把对话模板转为 token id；模型把每个 id 映射为向量，经过多层 Transformer，为词表中每个候选 token 给出分数；训练器据此判断标准答案 token 的分数是否足够高，并更新参数。

\`\`\`mermaid
flowchart LR
 A[JSONL messages] --> B[chat template 文本]
 B --> C[tokenizer: 整数 id]
 C --> D[causal LM: logits]
 D --> E[训练器: loss/梯度]
\`\`\`

任何环节错位，后续计算均不可信。损失下降只能说明优化过程在运行，无法说明输入与目标之间的对应关系正确。

## chat template 的归属与训练推理差异

chat template 是模型约定的对话排版方式：如何标记 user 与 assistant 的边界、system prompt 放在何处、用哪个特殊 token 结束回合。该排版不是外观问题。Qwen 使用自有模板训练，若替换为随手拼接的「问：……答：……」，输入分布立即偏离模型见过的格式，收敛变慢，对话边界也更容易学错。

模板随模型发布，不随使用者变化。它以 Jinja2 代码形式存放在 tokenizer 的 \`tokenizer_config.json\` 中，\`apply_chat_template()\` 保证所有调用方得到同一份排版。

训练与推理在模板参数上只差一处：训练使用 \`add_generation_prompt=False\`，因为样本已含完整 assistant 回答，渲染到序列末尾即可；推理使用 \`True\`，在用户消息之后打开 assistant 的作答位置，由模型继续生成。两处取值不一致，等于训练与评测使用两套格式。

## 训练栈的分层与参数预算

微调不由单个库完成。Hugging Face 将训练栈拆为若干层，每层解决一个具体问题，使用这些组件不仅减少代码量，也复用经过大量项目验证的实现。

| 库 | 解决的问题 | 关键产物 | 缺失时的后果 |
|---|---|---|---|
| Datasets | 统一加载与变换大规模数据 | 内存映射缓存、\`.map()\`、数据划分 | 自行实现解析与缓存，内存管理复杂 |
| Tokenizers | 文本到 id 的速度与一致性 | Rust 实现的分词器 | 分词慢；词表不配套导致 id 错位 |
| Transformers | 模型与 tokenizer 的加载和训练 | \`AutoModel*\`、Trainer | 手写架构加载与训练循环 |
| PEFT | 参数高效微调 | LoRA 等 adapter | 全参数微调，显存与存储开销高 |
| TRL | 对齐阶段的标准流程 | SFTTrainer、DPO | 自行拼装对齐训练，容易出错 |

本章使用 Datasets、Tokenizer（经 \`AutoTokenizer\`）与 Transformers 加 Trainer；PEFT 与 TRL 在后续章节引入。需要先记住一条限制：上一阶段自行训练的 \`tokenizer.json\` 不能用于 Qwen。开源模型的 embedding 权重与自身词表绑定，替换之后同一 id 指向其他 token，输出会立即变成乱码。

Trainer 解决「如何训练」，「训练哪些参数」则是更早的决策，直接决定显存与存储预算。

| 维度 | 全参数微调 | PEFT（以 LoRA 为例） |
|---|---|---|
| 更新对象 | 全部权重 | 冻结基座，只训练小 adapter |
| 显存需求 | 保存全部梯度与优化器状态 | 只保存 adapter 状态，显著更低 |
| 存储 | 每个任务一份完整权重 | 一个基座加若干 MB 的 adapter |
| 适用场景 | 数据充足、需要学习新能力 | 行为与格式适配、显存有限 |
| 风险 | 过拟合、灾难性遗忘 | 秩不足时容量有限 |

下一阶段先在全参数设置下观察损失行为，其后才用 PEFT 在有限显存上完成微调。本章只需理解各库的分工与两列对照表。

## Trainer 与手写训练循环的比较

「训练是 for 循环中的前向、反向与参数更新」听起来简单，需要写对的细节却很多：设备放置与混合精度、梯度清零与累积、调度器的步进顺序、\`model.train()\` 与 \`eval()\` 的切换、检查点的保存与恢复、日志与评测循环、多卡并行。每一处都可能静默出错。

| 手写循环的常见错误 | 后果 |
|---|---|
| 遗漏 \`optimizer.zero_grad()\` | 梯度跨 batch 累加，损失异常波动 |
| 遗漏 \`train()\` 与 \`eval()\` 切换 | dropout 行为错误，评测失真 |
| labels 与输入错位 | 模型学习预测输入自身，而非下一个 token |
| 精度与设备处理不当 | 显存溢出，或训练速度无法接受 |
| 自行实现检查点逻辑 | 中断后无法续训，实验不可复现 |

Trainer 将上述工作封装为配置驱动的组件：声明 \`TrainingArguments\`，传入 model、tokenizer 与 dataset，训练循环及其工程细节由库内统一实现，并与 Datasets 的数据列、加速器及 Hub 上传兼容。

封装不等于无需理解。损失、epoch 与 batch 等概念仍需掌握，否则报错时无法定位原因。

## 接线验收脚本与排错

四个组件各自负责一段流程，各有一个必须检查的点：Dataset 的最后一条消息是 assistant；Tokenizer 使用基座模型自带的版本；Model 与 tokenizer 来自同一个 \`model_id\`；Trainer 留到下一阶段启用。

建立 \`finetune/src/inspect_stack.py\`：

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

在项目根目录运行 \`python -m finetune.src.inspect_stack\`。预期输出 train 与 validation 的条数、非空的 token 数，并生成 \`stack-check.txt\`。tokenizer 词表大小应不超过模型配置的 \`vocab_size\`，两者不要求相等：Qwen2.5-0.5B-Instruct 的嵌入矩阵为对齐硬件做了填充，模型侧 \`vocab_size\` 为 151936，分词器侧长度为 151665，多出的行不会被任何真实 id 引用。打开 \`stack-check.txt\`，确认 system、user、assistant 三个角色与回答文字都出现在渲染结果中；若只有用户问题，说明 JSONL 中 assistant 消息格式有误，需要回到上一章修正数据。

\`max_length=512\` 是这次练习的上限。每条样本的 token 长度都应记入报告，发生截断时长答案的尾部会被静默丢弃。截断后不应直接把上限调大，需要先确认显存能够承担 \`batch_size × length\`。

另一处是 \`add_generation_prompt\` 的取值：训练用 \`False\`，推理用 \`True\`，不一致会使模型学到错误的对话边界，在本应继续回答的位置重新开启 assistant 回合。

完成后应得到一份可复现的环境检查记录：最长 token 数、pad 与 eos 的 id、模型 ID、\`transformers\` 版本。典型报错有三类：\`ValueError\` 且提示 \`tokenizer.chat_template is not set\`，表示 tokenizer 未提供模板或版本不支持，应按模型卡确认模板后重新抽查；\`CUDA out of memory\` 在本章可先用 CPU 完成格式检查，格式确认后再考虑下一阶段的 GPU；渲染文本只见 user 不见 assistant，则属于 JSONL 结构错误，需修正数据。

## 要点

- 训练前先验证管线：JSONL 经 chat template 与分词器到达模型，任何错位都会产生看似正常的错误结果。
- 模板随模型发布，训练与推理的差别在于 \`add_generation_prompt\` 的取值。
- Datasets、Tokenizers、Transformers、PEFT 与 TRL 分层协作，参数预算由全参数或 PEFT 的选择决定。
- tokenizer 的词表长度可以小于模型配置的 \`vocab_size\`，这是嵌入矩阵填充的结果；模型与分词器必须来自同一模型。
`;export{e as default};