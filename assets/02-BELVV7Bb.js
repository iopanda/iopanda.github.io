var e=`---
title: Vision encoders and projectors: mapping and aligning visual representations
date: 2026-09-02
category: ai-basics
summary: A close look at the vision encoder and projector in a vision-language model, covering CLIP's contrastive objective, LLaVA's two-stage training and image-text retrieval behaviour.
tags: [multimodal, vision-language]
keywords: [vision encoder, CLIP, contrastive learning, projector, visual instruction tuning]
draft: false
---

The route of inserting visual tokens into a text sequence is established, but one question remains: how an image becomes a representation the LLM can read. Three components answer it. A vision encoder turns pixels into vectors, a projector maps those vectors into text embedding space, and the LLM fuses and generates.

## The three components and the data flow

| Component | Input | Output | Training state |
|---|---|---|---|
| Vision encoder | image (e.g. 336×336×3 pixels) | per-patch features and a whole-image embedding | usually frozen |
| Projector | visual features (e.g. 1024 dimensions) | visual tokens matching the text embedding width | trainable |
| LLM | concatenated text embeddings and visual tokens | next-token probabilities | frozen or LoRA-tuned |

The data passes through five steps: the image is cut into patches and the encoder outputs 24×24=576 visual features; the projector maps each feature to the text embedding width; text is tokenised and looked up in the embedding table; the two token types are concatenated into one sequence and enter every LLM layer for self-attention; loss is computed on the text portion only, and the model generates an answer autoregressively.

## Limits of raw pixels and patch splitting

An LLM input layer is essentially a lookup from a discrete token to an embedding, where each symbol owns a learnable vector. An image is not a discrete symbol. A 336×336 colour image contains 336×336×3≈339,000 values, and feeding it in directly faces three obstacles: images have no tokeniser and no word boundaries between pixels; more than three hundred thousand values as a sequence exceeds attention compute budgets; and pixel values occupy a different semantic space from text embeddings, so the model has little basis for relating the brightness of row 100, column 50 to a cat.

An encoder is therefore needed to compress the image into a small set of semantic vectors, followed by a projection that places them in the LLM's representation space. Taking CLIP's ViT-L/14 as an example, encoding proceeds in three steps: a 336×336 image is cut into 14×14 tiles, giving 24×24=576 patches; each patch is flattened, projected linearly and given positional encoding to form a visual sequence; the sequence runs through a Transformer encoder with self-attention, producing per-patch features, while the \`[CLS]\` token at the start projects to a whole-image embedding.

| Encoder | Patch | Resolution | Vision tokens | Feature dimension |
|---|---|---|---|---|
| CLIP ViT-B/32 | 32×32 | 224×224 | 49 | 768 |
| CLIP ViT-L/14 | 14×14 | 336×336 | 576 | 1024 |
| SigLIP-So400m | 14×14 | 384-scale (varies) | hundreds (varies) | 1152 |

A whole-image embedding is one vector, while per-patch features are 576 vectors. Retrieval uses the former, and a VLM uses the latter. The encoder understands nothing by itself; its training objective determines what the vectors mean, which is why CLIP's training method matters.

## CLIP's contrastive objective

CLIP (Contrastive Language-Image Pre-training, OpenAI, 2021) was trained on roughly 400 million web image-text pairs, with text acting as supervision: the alt text or caption attached to an image on a web page serves as its label.

Training uses two towers and a contrastive loss. An image tower (ViT or ResNet) and a text tower (Transformer) encode independently and meet only at the loss. Within a batch, image $i$ and sentence $i$ form a positive pair, and the remaining $N-1$ combinations are negatives that happened to share the batch. The objective builds an $N\\times N$ cosine similarity matrix and raises the diagonal while lowering the off-diagonal:

$$
\\mathcal{L}_{\\mathrm{CLIP}}=\\frac{1}{2}\\left[\\mathrm{CE}\\left(\\frac{V T^{\\top}}{\\tau}, y\\right)+\\mathrm{CE}\\left(\\frac{T V^{\\top}}{\\tau}, y\\right)\\right]
$$

Here $V$ and $T$ are normalised image and text embeddings, $y=(0,\\ldots,N-1)$ holds the pair labels, and the two cross-entropy terms cover image-to-text and text-to-image directions. A schematic implementation:

\`\`\`python
def clip_loss(image_emb, text_emb, tau=0.07):   # 示意:完整实现见 transformers
    logits = image_emb @ text_emb.T / tau       # N×N 相似度,τ 可学习
    labels = torch.arange(len(image_emb))
    return (F.cross_entropy(logits, labels)
          + F.cross_entropy(logits.T, labels)) / 2   # 对称:图→文、文→图
\`\`\`

Batch size is therefore a key variable, because negatives come from other image-text pairs in the batch. At batch 32768, each image must identify its matching text among more than 32,000 distractors; more negatives and harder discrimination yield more distinctive representations. The original CLIP trained on 256 V100 GPUs, and this requirement accounts for most of that cost. SigLIP (Google, 2023) replaces the softmax with a pairwise sigmoid objective, removing the global normalisation across the batch and reducing the dependence on very large batches. Qwen2.5-VL does not use SigLIP; its vision tower is a self-trained window-attention ViT, whereas PaliGemma and Idefics use SigLIP vision towers.

CLIP features make a suitable VLM backbone for four reasons. Contrastive training already aligns images and text in one semantic space, so the projector performs a small adjustment rather than alignment from scratch; natural-language supervision organises representations by meaning rather than pixel similarity, and CLIP ViT-L/14 reaches roughly 76% zero-shot accuracy on ImageNet without any further training; LLaVA showed that a frozen CLIP ViT still yields an effective VLM, saving visual pretraining cost; and weights and preprocessing are available in transformers and open_clip.

## The projector and LLaVA's two-stage training

Dimension mismatch is the first obstacle. CLIP ViT-L/14 emits 1024-dimensional features while Vicuna-7B embeds at 4096 dimensions, and the deeper difference is that the two occupy different semantic spaces. The projector is a trainable network in between that maps each feature independently; a linear layer is written $W\\cdot v$, and from LLaVA-1.5 onward a two-layer MLP worked better.

Visual pretraining requires billions of image-text pairs and substantial GPU time that most teams cannot afford. Pretrained LLMs and CLIP weights are already public, so freezing both ends and training a small middle module is the lowest-cost assembly. LLaVA's two-stage training is organised around the projector.

| Stage | Data | Frozen | Trained |
|---|---|---|---|
| Feature alignment | image-caption pairs (595K filtered from CC3M) | vision encoder and LLM | projector only |
| End-to-end instruction tuning | (image, instruction, answer) | vision encoder | projector and LLM (or LoRA) |

Stage one freezes the LLM because visual tokens are not aligned yet and its input is close to noise; end-to-end training at that point damages language ability. The projector is first trained until visual tokens read like text, and stage two then unlocks the LLM for instruction tuning, still with loss on the text portion only. Modern variants preserve the principle. Connectors include perceiver resamplers (Flamingo, Idefics), Qwen2.5-VL's 2×2 merge with an MLP, and SmolVLM's pixel shuffle with an MLP; the skeleton remains an encoder turning images into vectors, a connector mapping them into text space, and an LLM that fuses and generates.

## Image-text retrieval

Collect three to five local images and implement a text query over the most similar top-k images:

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

Each query should rank its best match first. \`logits_per_text\` is the similarity logit from the text side, already temperature-scaled; softmax changes magnitudes but not order, so taking top-k directly is valid. It is the inference-time form of the similarity matrix in the loss above.

To inspect similarity values without the wrapper, open_clip can be used (install with \`pip install open_clip_torch\`):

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

The key observation is that \`encode_image\` and \`encode_text\` return the same width (512), which is the precondition for a dot product: matching dimensions come from design, and comparable semantics come from contrastive training. Replacing the text with unrelated words flattens the distribution, which is itself a useful diagnostic.

## Failure modes and capability limits

| Symptom | Action | Cause |
|---|---|---|
| All similarities close, no discrimination | Check whether query and image domains differ greatly; use a more specific query | Flat distributions arise from distant domains or vague queries |
| top-1 consistently wrong | Verify that images went through processor resizing; use a more direct query | Preprocessing size must match training resolution |
| Insufficient VRAM or slow downloads | Switch to \`openai/clip-vit-base-patch32\` or open_clip ViT-B-32 | ViT-L/14 has higher resolution and more parameters |
| Failure to localise an object | Use a detection or segmentation model | CLIP performs global semantic matching, not spatial localisation |

A common engineering confusion concerns CLIP's scope. It suits semantic retrieval over whole images but not localising a small object in a scene; its output is a global embedding without region-level information. The encoder maps images to semantic vectors, the projector translates those vectors into text space, and contrastive learning determines the semantic organisation of the representation. A VLM's visual ability rests on these three mechanisms.

## Key points

- A VLM consists of a vision encoder, a projector and an LLM; the first two are usually frozen or partly frozen, with training concentrated on the projector and instruction tuning.
- A ViT splits an image into patches and encodes per-patch features; whole-image embeddings and per-patch features serve different purposes.
- CLIP aligns images and text through in-batch contrastive learning, is sensitive to the number of negatives and therefore depends on large batches.
- The projector handles dimension and semantic-space mapping, and LLaVA's two-stage training aligns visual tokens before unlocking the LLM.
- CLIP supports global semantic retrieval and offers no localisation; spatial tasks require detection or segmentation models.
`;export{e as default};