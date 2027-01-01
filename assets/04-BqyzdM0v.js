var e=`---
title: 视觉语言模型微调：冻结视觉编码器与语言分支 LoRA
date: 2026-09-03
category: ai-basics
summary: 视觉语言模型微调通常冻结视觉编码器，只对语言分支施加 LoRA，并把损失限制在回答文本上。
tags: [multimodal, vlm-finetune]
keywords: [视觉语言模型微调, LoRA, 损失掩码, 视觉分词, 灾难性遗忘]
draft: false
---

通用视觉语言模型（vision-language model, VLM）在自然图像上经过大规模预训练，但缺少特定领域的版式、术语与截图结构。课程 PPT 的版式、术语、圈注，报错截图中的字段名，模型通常能判断其中有内容，却未必能给出与领域语义一致的回答。微调以一批经过审核的（图像、指令、回答）样本，调整模型借助图像作答的方式。

微调与纯文本监督微调同构：目标仍是预测下一个 token，主要改变输出分布与作答倾向，不保证新增知识；输入中多出一路视觉 token。前一章已经说明，图像与文本错配或图像质量不足都会在训练中被直接学习，因此本章以通过质检的数据为前提。

| 对比项 | 纯文本 SFT | VLM 微调 |
|---|---|---|
| 样本形态 | 问题–回答文本 | （图像、指令、回答），user 消息带图像内容块 |
| 损失位置 | 回答 token | 回答的文本 token；图像与 padding 的标签为 -100 |
| 改动范围 | 语言模型注意力投影 | 视觉编码器冻结；LoRA 注入语言分支 |
| 基座示例 | Qwen2.5-0.5B-Instruct | Qwen2.5-VL-3B-Instruct |
| 处理对象 | tokenizer | processor（分词器与图像处理器） |
| 工具 | TRL SFTTrainer | TRL SFTTrainer（\`processing_class=processor\`） |

## 冻结范围与训练目标

Qwen2.5-VL 一类模型由三部分组成：视觉编码器把像素转换为 patch 特征，merger 投影器把视觉特征对齐到文本空间，语言模型完成推理与生成。视觉编码器通常冻结。它在通用视觉特征上已有较好表现，而领域数据往往只有几十张图；在这一规模上解冻视觉编码器会显著提高过拟合与灾难性遗忘风险，使模型记住少数样本并削弱通用视觉能力。LoRA 主要注入语言分支的注意力投影 \`q_proj\` 与 \`v_proj\`，让语言模型依据视觉 token 按领域方式作答。

LoRA 以低秩分解表示权重增量。对预训练权重矩阵 $W_0\\in\\mathbb{R}^{d\\times k}$，更新后的权重为

$$
W' = W_0 + \\frac{\\alpha}{r} B A, \\quad B\\in\\mathbb{R}^{d\\times r},\\ A\\in\\mathbb{R}^{r\\times k}
$$

其中 $r$ 为秩，$\\alpha$ 为缩放系数，$A$ 与 $B$ 为可训练矩阵；前向计算时只有增量部分参与梯度更新。这样可训练参数远低于全量微调，adapter 的体积也更小。

投影器是否训练存在两种路线。LLaVA 式两阶段会在第一阶段单独训练投影器完成视觉与文本空间的对齐；TRL 的单阶段路线默认冻结视觉侧，只对语言侧施加 LoRA，通过注意力层的小幅修正完成任务。本章采用单阶段方案；若领域版式与预训练分布差异很大，可以把 merger 加入 \`target_modules\` 作为对照实验。

微调改变的是作答方式，并非引入新的事实来源。图中没有的信息无法通过微调获得。前一章刻意保留的拒答样本在这里发挥作用：模型需要在领域内学会在证据不足时明确拒答，否则幻觉行为会延续。选择 LoRA 而非更大基座的原因也在于此：更大的通用模型同样不熟悉领域术语，参数与算力成本却线性增长；参数高效微调把行为调整的成本压缩到数十 MB 的 adapter 与单张消费级显卡。

## 目标层核对与 LoRA 配置

动手前需要确认模型中层名的实际形式，不能直接照搬其他架构的配置。

\`\`\`bash
python -c "from transformers import AutoModelForImageTextToText as A; m=A.from_pretrained('Qwen/Qwen2.5-VL-3B-Instruct'); print([n for n,_ in m.named_modules() if n.endswith('q_proj')][:4]); print([n for n,_ in m.named_modules() if n.endswith('qkv')][:2])"
\`\`\`

输出通常包含两族名称。语言模型每层具有 \`q_proj\`、\`k_proj\`、\`v_proj\`、\`o_proj\`；视觉编码器使用融合的 \`qkv\`。因此 \`target_modules=["q_proj","v_proj"]\` 只命中语言分支，视觉塔不会被修改。名称与预期不符时应调整配置，而不是继续运行。

## 图像预处理与损失掩码

processor 由分词器与图像处理器组成。图像处理器按模型约束缩放图像，例如 Qwen2.5-VL 使用 min/max pixels 实现动态分辨率，在保持宽高比的前提下调整尺寸，再执行归一化并按需要切分 patch，输出 \`pixel_values\` 与位置网格。文本照常 tokenize，图像位置插入 \`<|vision_start|>\` 等特殊标记。

前一章 JSONL 中的 \`{"type":"image"}\` 只是占位声明。训练前必须把真实图像对象填入消息，与文本一起交给 processor 处理；至此才结束“JSONL 中不包含像素”的约定。

损失掩码是另一关键环节。序列中同时存在视觉 token 与文本 token，监督信号只来自文本。图像 token 与 padding 的位置标签设为忽略索引 \`-100\`，system 与 user 消息按配置（如 \`completion_only_loss\`）同样排除。模型不会因预测正确一个视觉 patch 而获得奖励，损失只衡量在看到图像之后，回答与参考文本的接近程度。

## 训练脚本与运行检查

\`\`\`python
import json
from pathlib import Path
from PIL import Image
from datasets import Dataset
from peft import LoraConfig
from transformers import AutoModelForImageTextToText, AutoProcessor, TrainingArguments
from trl import SFTTrainer

DATA, model_id = Path("vlmdemo/data"), "Qwen/Qwen2.5-VL-3B-Instruct"

def build(name):
    samples = []
    for line in (DATA / f"{name}.jsonl").read_text().splitlines():
        r = json.loads(line)
        img = Image.open(DATA / r["image"]).convert("RGB")     # 03 章:相对路径
        for c in r["messages"]:                                # 占位块换成真图
            if c["role"] == "user":
                c["content"] = [{"type": "image", "image": img}] + \\
                               [x for x in c["content"] if x["type"] == "text"]
        samples.append({"messages": r["messages"]})
    return Dataset.from_list(samples)

processor = AutoProcessor.from_pretrained(model_id)
model = AutoModelForImageTextToText.from_pretrained(
    model_id, torch_dtype="bfloat16")          # 显存不足:4-bit 加载走 QLoRA

peft = LoraConfig(r=8, lora_alpha=16, lora_dropout=0.05,
                  target_modules=["q_proj", "v_proj"], task_type="CAUSAL_LM")
args = TrainingArguments(
    output_dir="vlmdemo/runs/vlm-lora-v1", num_train_epochs=3,
    per_device_train_batch_size=1, gradient_accumulation_steps=4,  # 24 条 → 每 epoch 6 步
    learning_rate=2e-4, bf16=True, gradient_checkpointing=True,
    logging_steps=1, eval_strategy="steps", eval_steps=6,
    save_strategy="steps", save_steps=6, report_to="none", seed=42)
trainer = SFTTrainer(model=model, args=args, train_dataset=build("train"),
    eval_dataset=build("valid"), peft_config=peft, processing_class=processor)
trainer.train()
trainer.save_model("vlmdemo/runs/vlm-lora-v1/best-adapter")
\`\`\`

运行 \`python -m vlmdemo.finetune.train_vlm\` 后确认三件事：train loss 下降；valid loss 按计划出现；\`runs/vlm-lora-v1/\` 中存在 adapter 与日志。可训练参数应只占总参数的极小比例，打印方式与纯文本 SFT 一致。可训练参数规模只是配置检查，最终效果仍由留出集判断。

## 留出集评测与失败处理

评测纪律来自前一章：valid 的 6 张图从未以任何形式进入 train。评测把 base（微调前）与 adapter（微调后）并排放在这 6 张新图上，逐问记录，不只挑选效果改善的样例。

\`\`\`python
from transformers import AutoModelForImageTextToText, AutoProcessor
from peft import PeftModel

proc = AutoProcessor.from_pretrained(model_id)
base = AutoModelForImageTextToText.from_pretrained(model_id, torch_dtype="bfloat16").to("cuda")
ft   = PeftModel.from_pretrained(base, "vlmdemo/runs/vlm-lora-v1/best-adapter")

def ask(model, row):                                  # row 来自 build("valid")
    msgs = row["messages"][:-1]                       # system + user(含图)
    img  = next(c["image"] for c in msgs[-1]["content"] if c["type"] == "image")
    text = proc.apply_chat_template(msgs, tokenize=False, add_generation_prompt=True)
    inp  = proc(text=[text], images=[img], return_tensors="pt").to("cuda")
    out  = model.generate(**inp, max_new_tokens=128, do_sample=False)  # 冻结采样,可复现
    return proc.decode(out[0][inp["input_ids"].shape[1]:], skip_special_tokens=True)

for i, row in enumerate(build("valid")):
    print(f"[{i}] 微调前:", ask(base, row))
    print(f"[{i}] 微调后:", ask(ft, row))
\`\`\`

按正确、错误、拒答三种状态给每条回答评分。生成参数需要固定（\`do_sample=False\`），题目与图像保持一致，才能把差异归因于微调。valid loss 与样例回答需要同时观察：loss 是整体信号，样例回答是局部证据。

几种失败情形会反复出现。显存不足时改用 4-bit QLoRA（\`BitsAndBytesConfig\` 配合相同的 LoRA 配置），或换用 SmolVLM 等更小基座；3B 权重与激活值仍占用显存，adapter 节省的只是可训练参数。loss 下降但 valid 问答未改善时，需要回查数据：问题是否过于分散，答案是否能仅凭文本猜出。在 24 条样本的量级上，微调学到的往往只是表面风格。loss 异常偏高或不下降时，核对 transformers 与 trl 版本是否满足模型卡要求，并检查图像是否成功打开，图像加载失败会静默破坏样本。图上小字仍被读错或回答仍出现幻觉时，应承认 OCR 与分辨率构成的能力边界，并提高截图分辨率、复查拒答样本比例，而不是期待调参消除。环境变化后 adapter 输出异常时，需要找回基座 ID、transformers 版本与 processor，因为 adapter 只是权重增量 $\\Delta W$，必须叠加到同一基座之上。

视觉编码器冻结、语言分支施加 LoRA、损失只计算文本，这三项设置使几十条图文对能够改变通用 VLM 的输出倾向。但这种改变是否构成“看得懂图”，只能由未见过的图像决定。
`;export{e as default};