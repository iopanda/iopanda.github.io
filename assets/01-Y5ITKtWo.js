var e=`---
title: Multimodal models: input representations and fusion architectures for vision-language models
date: 2026-09-02
category: ai-basics
summary: A review of input encoding, projection and sequence fusion in vision-language models, with three fusion architectures compared and a first Qwen2.5-VL visual question answering run.
tags: [multimodal]
keywords: [multimodal model, vision-language model, vision encoder, visual tokens, fusion architecture]
draft: false
---

A text-only inference endpoint accepts strings, so an image request returns 400. The limitation lies in the interface rather than the model: there is no channel for pixels. A vision-language model (VLM) adds a path that encodes images in addition to the text path, so visual information also enters attention.

## Multimodal models and vision-language models

Multimodality means that a model handles text, images, audio and video and performs joint reasoning across them. The vision-language model is the most common instance: it both reads images and generates language. The difference from a text-only model is not parameter count but input channels. A text model's world consists of tokens and cannot represent an image; a VLM encodes pixels into a representation isomorphic to text.

| Dimension | Text-only LLM | Vision-language model |
|---|---|---|
| Input | tokenised text | text plus images, audio, video |
| Image input | not directly processed, relies on external description | encoded and included in computation |
| Typical tasks | writing, code, text QA | visual QA, chart understanding, screenshot support |

Real requests are inherently cross-modal: lecture slides combine diagrams and text, product pages provide a hero image alongside a specification table, and technical questions often attach an error screenshot. Handling text alone discards a substantial share of the information.

A workaround is a pipeline: extract text with OCR, produce labels with a vision model, then concatenate the results into a prompt for the LLM. The pipeline works but loses structure. Layout and spatial relations disappear in transcription, because OCR does not say which paragraph belongs to which figure; errors compound, since one wrong character upstream propagates into the answer; and later turns cannot revisit the original image for verification. Native multimodality places all modalities in one representation space and one attention stack, so information avoids a lossy text detour.

## The image encoding and projection chain

A multimodal pass has four stages. Text is tokenised. An image is cut into patches, for example 14×14 pixels, and a vision encoder (ViT) produces a sequence of visual features. Those features differ from text embeddings in dimension and semantic coordinates, so a lightweight projector, a linear layer or an MLP, maps them to the text embedding dimension and yields visual tokens. Visual and text tokens are concatenated into one sequence that enters the LLM's self-attention, where text tokens interact with image tokens. The LLM then generates an answer autoregressively token by token.

\`\`\`mermaid
flowchart LR
    A[text input] --> B[tokeniser] --> C[text tokens]
    D[image input] --> E[patchify + ViT] --> F[visual feature sequence]
    F --> G[projector alignment] --> H[visual tokens]
    C --> I[concatenate into one sequence]
    H --> I --> J[LLM self-attention<br>cross-modal fusion] --> K[decode answer]
\`\`\`

An image is not placed into the model in raw form; it is encoded, compressed and transcribed into a token sequence isomorphic to text. Visual question answering is conditional text generation: the model predicts continuation text conditioned on visual tokens.

## Image tokenisation and sequence position

The first design question is how an image becomes tokens. Images are continuous and two-dimensional while text is discrete and one-dimensional, so the two are not isomorphic. The standard solution is patchification: cut the image into tiles and encode each tile through a ViT into a vector. The token count follows resolution. In Qwen2.5-VL one visual token covers roughly a 28×28 pixel region, so a 560×560 image is about 20×20, or 400 visual tokens. Small text and dense tables require higher resolution, and both token count and compute cost rise accordingly.

The second question is alignment between visual and text spaces. ViT feature dimensions and semantic coordinates differ from LLM embeddings, and concatenation alone cannot create a meaningful correspondence. The projector performs the mapping so that both token types can be compared inside the same attention layer. The quality of that alignment decides whether the model understands the image or answers from textual priors, and the projector remains a primary target during later fine-tuning.

The third question is where visual information sits in the sequence. The mainstream design inserts visual tokens through a special placeholder, usually near the question; Qwen2.5-VL uses \`<|image_pad|>\`. Position is itself a design parameter: a prefix at the start of the sequence and an insertion near the question affect how the model binds image content to the question.

## Fusion architectures

By the point where vision and text meet, related architectures fall into three generations.

| Architecture | Approach | Examples | Trade-off |
|---|---|---|---|
| Early fusion | pixels or shallow features concatenated with text at the input | early VQA models | simple, but the semantic gap between pixels and tokens makes end-to-end alignment difficult |
| Cross-modal encoder | two towers encode separately, then interact through fusion layers or cross-attention | CLIP dual tower, Flamingo | strong alignment, but oriented toward matching and retrieval; generation needs an extra decoder |
| LLM-backend fusion | visual tokens inserted as a prefix and passed to an existing LLM | LLaVA, Qwen2.5-VL, SmolVLM | inherits the LLM's reasoning and instruction following, with mature tooling |

The LLaVA-style architecture adds a visual input channel to an LLM. Language ability is inherited from the pretrained LLM; the vision encoder is usually a pretrained CLIP vision tower kept frozen, and the main newly trained component is the projector, followed by instruction tuning. Attention, token generation, LoRA fine-tuning and vLLM deployment therefore carry over with little change, and the modification concentrates on input encoding.

## Minimum implementation and capability limits

Create \`multimodal/\` at the project root, activate the existing \`.venv\`, confirm that \`transformers\` meets the requirement (Qwen2.5-VL needs 4.49 or later), and write \`multimodal/src/vlm_ask.py\`:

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

Place a local image at \`multimodal/assets/demo.png\` and run \`python -m multimodal.src.vlm_ask\`. The output contains a visual token count and the model's answer, with more tokens for higher-resolution images. Sending the same question to a text-only model typically yields a statement that it cannot see images, an answer unrelated to the image, or an error on the image field. Each behaviour indicates that no pixels reached the model. Below 6 GB of VRAM, \`MODEL_ID\` can be switched to SmolVLM-256M-Instruct, whose weights are a few hundred megabytes; it runs on CPU but slowly, and loading and message formats stay nearly the same.

Receiving an image does not imply reliable understanding. The model still describes objects absent from the image, misses small print and confuses digits at insufficient resolution. Video is conceptually equivalent to sampling frames into a visual token sequence, while audio is usually transcribed to text first. Common failures have clear causes: lower \`max_pixels\` or choose a smaller model when VRAM is exhausted; configure a mirror or prefetch weights when downloads are slow; load the processor from the same directory as the model, since mixing them raises shape errors; and when output repeats placeholder tokens, check whether the image actually entered \`inputs\` through a chat template that includes it.

## Key points

- Multimodal models add an input channel; encoded images enter attention in the same sequence as text tokens.
- The visual token count depends on resolution and patch merging, and token position is an explicit design parameter.
- The projector maps visual features into text embedding space and is the main training target for alignment.
- LLM-backend fusion dominates because language ability is inherited and training and deployment tooling is reused.
- Visual question answering is limited by resolution, hallucination and modality coverage, so validation and fallback belong in the application layer.
`;export{e as default};