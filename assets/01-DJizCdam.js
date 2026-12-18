var e=`---
title: 多模态模型基础：视觉语言模型的输入表示与融合架构
date: 2026-09-02
category: ai-basics
summary: 梳理视觉语言模型的输入编码、投影对齐与序列融合机制，比较三类融合架构，并以 Qwen2.5-VL 完成首次看图问答。
tags: [multimodal]
keywords: [多模态模型, 视觉语言模型, 视觉编码器, 视觉 token, 融合架构]
draft: false
---

纯文本推理接口只接受字符串输入，收到图片时会返回 400。原因不在模型能力，而在接口没有接收像素的通道。视觉语言模型（vision-language model, VLM）在文本通道之外增加了一条编码图像的路径，使图像信息也进入注意力计算。

## 多模态模型与视觉语言模型

多模态（multimodal）指模型同时处理文本、图像、音频与视频，并在这些模态之间进行联合推理。视觉语言模型是其中最常见的一类，它同时具备读图与生成语言的能力。与纯文本模型的差别不在参数量，而在输入通道：文本模型的世界由 token 构成，图像无法表示；VLM 则把像素编码为与文本同构的表示。

| 维度 | 纯文本 LLM | 视觉语言模型 |
|---|---|---|
| 输入 | 分词后的文本 | 文本与图像、音频、视频 |
| 图像输入 | 无法直接处理，依赖外部转述 | 经编码后参与计算 |
| 典型任务 | 写作、代码、文本问答 | 看图问答、图表理解、截图答疑 |

现实请求天然跨模态：课程幻灯片同时包含图示与文字，商品页同时提供主图与参数表，技术提问常附报错截图。只处理文本意味着主动丢弃相当比例的信息。

一种替代方案是拼接流水线：先用 OCR 提取文字，再用视觉模型输出标签，最后拼成提示交给 LLM。该方案可行，但存在结构性损失。版面与空间关系在转写中丢失，OCR 无法说明某段文字对应哪张图；误差沿链条逐级放大，上游一个字符错误会传播到下游回答；多轮交互中模型无法回看原图进行核对。原生多模态让各模态进入同一表示空间与同一注意力层，信息无需经过有损的文本中转。

## 图像输入的编码与投影链路

多模态推理链路由四个环节组成。文本经分词器变成 token；图像先切成 patch（例如 14×14 像素），再由视觉编码器（ViT）编码为视觉特征序列。视觉特征的维度与语义坐标和文本 embedding 不一致，需要轻量投影器（线性层或 MLP）映射到文本 embedding 的维度，形成视觉 token。视觉 token 与文本 token 拼接为一条序列，进入 LLM 的自注意力层，文本 token 在这一层与图像 token 交互。LLM 随后按常规方式逐 token 自回归生成答案。

\`\`\`mermaid
flowchart LR
    A[文本输入] --> B[分词器] --> C[文本 token]
    D[图像输入] --> E[切 patch + ViT 编码] --> F[视觉特征序列]
    F --> G[投影器投影对齐] --> H[视觉 token]
    C --> I[拼接为一条 token 序列]
    H --> I --> J[LLM 自注意力<br>跨模态融合] --> K[逐 token 生成回答]
\`\`\`

图像并非以原始形式放入模型，而是被编码、压缩并转写为与文本同构的 token 序列。所谓看图，实质是以视觉 token 为上下文的条件文本生成：模型预测由此条件导出的后续文字。

## 图像 token 化与序列位置

图像如何变成 token 是第一个设计问题。图像是二维连续像素，文本是一维离散符号，两者不同构。通行做法是 patchify：把图像切成小块，每块经 ViT 得到一个向量。token 数量由分辨率决定。Qwen2.5-VL 中一个视觉 token 对应约 28×28 像素区域，560×560 的图像约为 20×20，即 400 个视觉 token。小字与密集表格需要更高分辨率，token 数量与计算成本随之上升。

第二个问题是视觉空间与文本空间的对齐。ViT 输出的特征维度与语义坐标都与 LLM 的 embedding 不同，直接拼接无法形成有效对照。投影器负责映射，使两类 token 能在同一注意力层中比较。对齐质量决定模型是理解图像内容还是仅依据文本先验作答，后续微调阶段优化的主要对象也包括投影器。

第三个问题是视觉信息在序列中的位置。主流做法是用特殊占位符把视觉 token 插入文本序列，通常位于问题附近，Qwen2.5-VL 使用 \`<|image_pad|>\`。位置本身是设计参数：作为前缀放在开头，或按提问位置就近插入，会影响模型对图像与问题对应关系的建模。

## 融合架构的分类与演进

按视觉与文本汇合的位置，相关架构大致分为三代。

| 架构 | 做法 | 代表 | 权衡 |
|---|---|---|---|
| 早期融合 | 像素或浅层特征与文本在输入端拼接 | 早期 VQA 模型 | 结构简单，但像素与 token 的语义差距大，端到端对齐困难 |
| 跨模态编码器 | 双塔分别编码，再用融合层或交叉注意力交互 | CLIP 双塔、Flamingo | 对齐质量高，但偏重匹配与检索，自由生成需额外解码器 |
| LLM 后端融合 | 视觉 token 作为前缀拼入序列，交给现成 LLM | LLaVA、Qwen2.5-VL、SmolVLM | 复用 LLM 的推理与指令跟随能力，工具链成熟 |

LLaVA 式架构为 LLM 增加视觉输入通道。语言能力继承自预训练 LLM；视觉编码器通常采用预训练的 CLIP 视觉塔并保持冻结，需要新训练的主要是投影器，之后是指令微调。因此注意力机制、token 生成、LoRA 微调与 vLLM 部署等经验大多可直接复用，变化集中在输入端编码。

## 最小实现与能力边界

在工程根目录创建 \`multimodal/\`，激活既有 \`.venv\`，确认 \`transformers\` 版本满足要求（Qwen2.5-VL 需要 4.49 及以上），再编写 \`multimodal/src/vlm_ask.py\`：

\`\`\`python
# vlm_ask.py —— 看图问答:VLM 版本(Qwen2.5-VL-3B-Instruct)
import torch
from transformers import AutoProcessor, Qwen2_5_VLForConditionalGeneration

MODEL_ID = "Qwen/Qwen2.5-VL-3B-Instruct"
IMAGE, QUESTION = "assets/demo.png", "这张图里有什么?请用一句话概括。"

model = Qwen2_5_VLForConditionalGeneration.from_pretrained(
    MODEL_ID, torch_dtype=torch.bfloat16, device_map="auto")
processor = AutoProcessor.from_pretrained(MODEL_ID, min_pixels=256 * 28 * 28,
                                          max_pixels=1280 * 28 * 28)

messages = [{"role": "user", "content": [
    {"type": "image", "image": IMAGE},
    {"type": "text", "text": QUESTION},
]}]
inputs = processor.apply_chat_template(
    messages, tokenize=True, add_generation_prompt=True,
    return_dict=True, return_tensors="pt").to(model.device)

pad = processor.tokenizer.convert_tokens_to_ids("<|image_pad|>")
print("视觉 token 数量:", (inputs.input_ids == pad).sum().item())

with torch.no_grad():
    out = model.generate(**inputs, max_new_tokens=256, do_sample=False)
answer = processor.batch_decode(out[:, inputs.input_ids.shape[1]:],
                                skip_special_tokens=True)[0]
print("回答:", answer)
\`\`\`

准备一张本地图像放到 \`multimodal/assets/demo.png\`，执行 \`python -m multimodal.src.vlm_ask\`。输出包含视觉 token 数量与模型回答两行，高分辨率图像的 token 数更多。将同一问题交给纯文本模型，常见结果为声明无法查看图片、生成与图像无关的答案，或直接对图像字段报错。这些行为都说明文本模型未收到任何像素。显存不足 6 GB 时可将 \`MODEL_ID\` 换为 SmolVLM-256M-Instruct，其权重为数百 MB 量级，可在 CPU 上运行但速度较慢，加载方式与消息格式基本一致。

模型能接收图像并不意味着可靠理解。它仍会产生图像中不存在的描述，遗漏小字，在分辨率不足时混淆数字。视频在概念上等价于按帧采样为图像 token 序列，音频通常先转写为文本再输入。常见故障有明确对应关系：显存不足时降低 \`max_pixels\` 或换用更小模型；下载缓慢时配置镜像或预取权重；processor 与模型必须从同一目录加载，混用会触发 shape 错误；输出重复占位符时，应检查图像是否真正进入 \`inputs\`，即是否使用了包含图像的对话模板。

## 要点

- 多模态模型增加的是输入通道，图像经编码后与文本 token 在同一序列中参与注意力计算。
- 图像 token 数由分辨率与 patch 合并策略决定，视觉 token 位置是显式设计参数。
- 投影器负责把视觉特征映射到文本 embedding 空间，是对齐质量的主要训练对象。
- LLM 后端融合成为主流，因为语言能力可继承，训练与部署工具链可复用。
- 看图问答受分辨率、幻觉与模态覆盖范围限制，需要在应用层设置校验与降级策略。
`;export{e as default};