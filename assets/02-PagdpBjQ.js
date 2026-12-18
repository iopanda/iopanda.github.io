var e=`---
title: 视觉编码器与投影器：视觉表征的映射与对齐
date: 2026-09-02
category: ai-basics
summary: 解析视觉语言模型的视觉编码器与投影器，说明 CLIP 对比学习目标、LLaVA 两阶段训练及其在图文检索中的表现。
tags: [multimodal, vision-language]
keywords: [视觉编码器, CLIP, 对比学习, 投影器, 视觉指令微调]
draft: false
---

视觉 token 拼接进文本序列这一路线已经成立，但仍有一个问题没有回答：图像如何变成 LLM 能够读取的表示。答案由三个组件共同完成。视觉编码器把像素变成向量，投影器把向量映射到文本 embedding 空间，LLM 负责融合与生成。

## 视觉语言模型的三组件与数据流

| 组件 | 输入 | 输出 | 训练状态 |
|---|---|---|---|
| 视觉编码器 | 图像（如 336×336×3 像素） | 逐 patch 的视觉特征与整图 embedding | 通常冻结 |
| 投影器 | 视觉特征（如 1024 维） | 与文本 embedding 同维的视觉 token | 可训练 |
| LLM | 文本 embedding 与视觉 token 的拼接序列 | 文本 token 概率 | 冻结或用 LoRA 微调 |

数据经过五个步骤：图像切成 patch，编码器输出 24×24=576 个视觉特征；投影器把每个特征映射为与文本 embedding 同维的向量；文本经分词与 embedding 查表得到文本 token；两类 token 拼接成一条序列，进入 LLM 各层执行自注意力；损失只计算文本部分，模型自回归生成回答。

## 像素输入的限制与 patch 切分

LLM 的输入层本质上是“离散 token 到 embedding”的查表，词表中每个符号对应一个可学习向量。图像不是离散符号。一张 336×336 的彩色图像包含 336×336×3≈33.9 万个数值，直接输入存在三方面障碍：图像没有分词器，像素之间也不存在词边界；三十多万个数值作为序列送入，注意力计算量无法承受；像素值与文本 embedding 处于不同语义空间，模型难以从“第 100 行第 50 列的亮度”中学到与“猫”的关联。

因此需要编码器先把图像压缩为少量带语义的向量，再通过投影把向量放入 LLM 的表示空间。以 CLIP 常用的 ViT-L/14 为例，编码分三步：把 336×336 图像切成 14×14 的小块，共 24×24=576 个 patch；每个 patch 展平后经线性层投影为向量，加上位置编码，形成视觉序列；序列经 Transformer 编码器执行自注意力，输出逐 patch 特征，序列开头的 \`[CLS]\` 标记输出经投影得到整图 embedding。

| 编码器 | patch 尺寸 | 输入分辨率 | 视觉 token 数 | 特征维度 |
|---|---|---|---|---|
| CLIP ViT-B/32 | 32×32 | 224×224 | 49 | 768 |
| CLIP ViT-L/14 | 14×14 | 336×336 | 576 | 1024 |
| SigLIP-So400m | 14×14 | 384 级（实现而异） | 数百级（实现而异） | 1152 |

整图 embedding 只有一个向量，逐 patch 特征有 576 个。图文检索使用前者，VLM 使用后者。编码器本身不理解图像内容，向量的语义由训练目标塑造，因此需要考察 CLIP 的训练方式。

## CLIP 的对比学习目标

CLIP（Contrastive Language-Image Pre-training，OpenAI，2021）使用约 4 亿条网络图文对训练，文本在其中承担标注作用：网页图像附带的 alt 文本或说明即为标签。

训练采用双塔结构与对比学习。图像塔（ViT 或 ResNet）与文本塔（Transformer）独立编码，两个编码器仅在损失函数处交互。一个 batch 中第 $i$ 张图与第 $i$ 句文本构成正样本，其余 $N-1$ 个组合是批次内偶然配对的负样本。目标函数构造 $N\\times N$ 余弦相似度矩阵，使对角线分数高、非对角线分数低：

$$
\\mathcal{L}_{\\mathrm{CLIP}}=\\frac{1}{2}\\left[\\mathrm{CE}\\left(\\frac{V T^{\\top}}{\\tau}, y\\right)+\\mathrm{CE}\\left(\\frac{T V^{\\top}}{\\tau}, y\\right)\\right]
$$

其中 $V$ 与 $T$ 为归一化后的图像与文本 embedding，$y=(0,\\ldots,N-1)$ 为配对标签，两个交叉熵分别对应图像到文本与文本到图像两个方向。示意实现如下：

\`\`\`python
def clip_loss(image_emb, text_emb, tau=0.07):   # 示意:完整实现见 transformers
    logits = image_emb @ text_emb.T / tau       # N×N 相似度,τ 可学习
    labels = torch.arange(len(image_emb))
    return (F.cross_entropy(logits, labels)
          + F.cross_entropy(logits.T, labels)) / 2   # 对称:图→文、文→图
\`\`\`

batch 规模因此成为关键变量，因为负样本来自批次内的其他图文对。batch=32768 时，每张图像要在三万多个干扰项中识别对应文本；负样本越多、判别越困难，学到的表征越具区分度。CLIP 原版在 256 张 V100 上训练，主要成本即来自这一需求。SigLIP（Google，2023）将 softmax 替换为逐对 sigmoid 二分类，不再依赖整个 batch 上的全局归一化，从而降低了对超大 batch 的要求。Qwen2.5-VL 并未采用 SigLIP，其视觉塔是自训练的窗口注意力 ViT；PaliGemma、Idefics 等模型则使用 SigLIP 视觉塔。

这套特征适合作为 VLM 底座，有四个原因。对比学习已经把图像与文本对齐到同一语义空间，投影器只需做小幅调整而非从零对齐；自然语言监督使表征按语义组织而非按像素相似度组织，CLIP ViT-L/14 无需训练即可在 ImageNet 上达到约 76% 的 zero-shot 精度；LLaVA 表明冻结 CLIP ViT 仍可构建有效的 VLM，节省视觉预训练成本；权重与预处理在 transformers、open_clip 中开箱可用。

## 投影器与 LLaVA 两阶段训练

维度不一致是第一道障碍。CLIP ViT-L/14 输出的每个视觉特征是 1024 维，Vicuna-7B 的 embedding 是 4096 维；更根本的差异在于两者处于不同语义空间。投影器是位于中间的可训练网络，对每个特征独立映射：线性层写作 $W\\cdot v$，LLaVA-1.5 起改用两层 MLP，效果更好。

视觉预训练需要数十亿图文对和大量 GPU 训练时间，普通团队难以承担；预训练 LLM 与 CLIP 权重均已公开，冻结两端、训练中间小模块是成本最低的组装方式。LLaVA 的两阶段训练围绕投影器设计。

| 阶段 | 数据 | 冻结 | 训练 |
|---|---|---|---|
| 特征对齐 | 图文描述对（CC3M 过滤出的 595K 条） | 视觉编码器与 LLM | 仅投影器 |
| 端到端指令微调 | （图像，指令，回答） | 视觉编码器 | 投影器与 LLM（或 LoRA） |

第一阶段冻结 LLM 的原因是视觉 token 尚未对齐时其输入接近噪声，直接端到端训练会损害语言能力。先训练投影器使视觉 token 在 LLM 中“读起来像文本”，第二阶段再解锁 LLM，以指令数据微调，损失仍只计算文本部分。现代变体没有改变这一原理。连接器形态包括 perceiver 重采样器（如 Flamingo、Idefics）、Qwen2.5-VL 的 2×2 合并加 MLP，以及 SmolVLM 的 pixel shuffle 加 MLP；骨架仍是编码器把图像变成向量、连接器映射到文本空间、LLM 融合生成。

## 图文检索实现

准备 3 至 5 张本地图像，实现“文本查询到最相似 top-k 图像”的检索：

\`\`\`python
from transformers import CLIPProcessor, CLIPModel
import torch
from PIL import Image

model = CLIPModel.from_pretrained("openai/clip-vit-base-patch32")
proc = CLIPProcessor.from_pretrained("openai/clip-vit-base-patch32")

paths = ["cat.jpg", "street.jpg", "beach.jpg"]
imgs = [Image.open(p) for p in paths]
texts = ["一只橘猫趴在窗台上", "雨夜霓虹街道", "沙滩上的冲浪板"]
inp = proc(text=texts, images=imgs, return_tensors="pt", padding=True)
with torch.no_grad():
    logits = model(**inp).logits_per_text    # 形状 (查询数, 图像数)
    for i, t in enumerate(texts):
        topk = logits[i].topk(2).indices.tolist()
        print(t, "→", [paths[j] for j in topk])
\`\`\`

预期每句查询把最匹配的图像排在第一。\`logits_per_text\` 是文本视角的相似度对数，已经乘过温度缩放因子；softmax 只改变数值大小而不改变排序，因此可以直接取 top-k。它对应上文损失中的相似度矩阵在推理阶段的形式。

若需脱离封装直接检查相似度，可使用 open_clip（需 \`pip install open_clip_torch\`）：

\`\`\`python
import torch, open_clip
from PIL import Image
model, _, preproc = open_clip.create_model_and_transforms(
    "ViT-B-32", pretrained="laion2b_s34b_b79k")
tok = open_clip.get_tokenizer("ViT-B-32")
img = preproc(Image.open("beach.jpg")).unsqueeze(0)
with torch.no_grad():
    feats = model.encode_image(img)              # (1, 512)
    txts = model.encode_text(tok(["海滩", "会议室", "晚餐"]))   # (3, 512)
    sim = (feats @ txts.T).softmax(dim=-1)
print(sim)   # 图像与三类文本的匹配分布
\`\`\`

关键观察是 \`encode_image\` 与 \`encode_text\` 的输出维度相同（512），这是直接点积的前提：维度一致来自设计，语义可比来自对比训练。将文本替换为无关词汇时，分数分布趋于平坦，这一现象本身可作为诊断信号。

## 失败模式与能力边界

| 现象 | 处理 | 原因 |
|---|---|---|
| 所有相似度接近、缺乏区分度 | 检查查询与图像内容域是否差异过大，改用更具体的描述 | 域差异大或查询笼统时分布趋于平坦 |
| top-1 持续错误 | 核对图像是否经过 processor 缩放，使用更直接的查询 | 预处理尺寸必须匹配训练分辨率 |
| 显存不足或下载缓慢 | 换用 \`openai/clip-vit-base-patch32\` 或 open_clip 的 ViT-B-32 | ViT-L/14 分辨率更高、参数量更大 |
| 定位图中物体失败 | 改用检测或分割模型 | CLIP 做全局语义匹配，不做空间定位 |

工程上容易混淆的点是 CLIP 的能力范围。它适合按语义检索整幅图像，不适合定位图中某个小物体；它输出的是全局 embedding，不包含区域级信息。编码器负责把图像映射为语义向量，投影器负责把这些向量翻译到文本空间，对比学习则决定编码器按什么语义组织表征。VLM 的视觉能力建立在这三项机制之上。

## 要点

- VLM 由视觉编码器、投影器与 LLM 组成，前两者通常冻结或部分冻结，训练集中在投影器与指令微调。
- ViT 将图像切分为 patch 并编码为逐块特征，整图 embedding 与逐 patch 特征用途不同。
- CLIP 通过批内对比学习对齐图文，对负样本数量敏感，因此依赖大 batch。
- 投影器完成维度与语义空间映射，LLaVA 两阶段训练先对齐视觉 token，再解锁 LLM。
- CLIP 适用于全局语义检索，不提供定位能力，空间任务需要检测或分割模型。
`;export{e as default};