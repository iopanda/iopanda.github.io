var e=`---
title: Image-text data preparation: building and auditing vision-language samples
date: 2026-09-03
category: ai-basics
summary: A vision-language fine-tuning sample pairs an image with an instruction and an answer; this section covers schema, quality checks, licensing and train-eval separation.
tags: [multimodal, image-text-data]
keywords: [image-text data, visual instruction tuning, data licensing, data leakage, image quality auditing, dataset card]
draft: false
---

A text dataset fits in a single JSONL file. Image-text data keeps images on disk and records references in JSON. Whether an image matches its instruction, whether its licence permits use, and whether training and evaluation images overlap are separate failure conditions; any one of them can make a dataset unusable or unlawful.

A vision-language model (VLM) fine-tuning sample consists of an image, an instruction and an answer. It shares the loss rule of text-only supervised fine-tuning: loss is computed only on assistant answer tokens, while system and user messages serve as context. The difference is an image content block inside the user message, which the vision encoder turns into visual tokens that participate in attention. Let $v$ be the visual token sequence and $y$ the answer tokens; the training objective is

$$
\\mathcal{L}=-\\sum_{t=1}^{|y|}\\log p_\\theta(y_t \\mid y_{<t}, v, x_{\\mathrm{sys}})
$$

where $x_{\\mathrm{sys}}$ is the system prompt and user text. The image changes the conditioning context but supplies no direct supervision; supervision comes entirely from the answer.

| Data shape | Role of the image | Typical sample | Use |
|---|---|---|---|
| Image-text pair | One sentence for the whole image | (image, "an orange cat on a keyboard") | Alignment; trains the projector |
| Visual instruction | The image content can be queried | (image, "how many cats?", "two") | Fine-tuning for domain visual QA |
| Multi-turn visual dialogue | The image persists across turns | (image, follow-up, follow-up) | Close to product interaction; highest build cost |

Image-text pairs attach one description to a whole image and are common in alignment training for the projector. Visual instructions make the image content queryable and form the main shape for fine-tuning. Multi-turn dialogue carries the image across turns, resembles product use more closely and costs the most to construct. LLaVA established a representative recipe on this route: starting from COCO images, it used GPT-4 to generate roughly 150,000 instructions covering conversation, detailed description and complex reasoning, extending image description into visual instruction following. The resulting dataset is LLaVA-Instruct-150K. Its lesson is that data constrains task form more strongly than model size constrains capability: an image described with the wrong object teaches a stable wrong mapping, and questions that only ask about colour never create counting ability. Data sets the ceiling that training can approach.

## JSONL structure and image references

The format adds two elements to the text messages representation: a top-level \`image\` field and an image content block in the user message. Pixels stay out of JSON, and the JSON records references only, so every line remains readable, diffable and auditable.

\`\`\`json
{"id":"t-001","image":"images/slide07.png","messages":[{"role":"system","content":"你是课程答疑助手,只能依据截图内容回答;图里没有的信息要明确说看不到。"},{"role":"user","content":[{"type":"image"},{"type":"text","text":"这张架构图里,哪一部分负责把图像变成向量?"}]},{"role":"assistant","content":"图中最左侧的视觉编码器负责把图像编码成向量,再经投影层送入语言模型。"}]}
{"id":"t-002","image":"images/slide07.png","messages":[{"role":"system","content":"你是课程答疑助手,只能依据截图内容回答;图里没有的信息要明确说看不到。"},{"role":"user","content":[{"type":"image"},{"type":"text","text":"训练完成后,投影层还能继续调整吗?"}]},{"role":"assistant","content":"截图上没有说明训练后的调整方式;我只能看到架构图,无法回答这个问题。"}]}
\`\`\`

Field conventions are strict. \`image\` is always a relative path resolved against the data directory; a personal absolute path breaks after the data moves to another machine and exposes a local path when uploaded to the Hub. A URL is acceptable when the fetch date is recorded and a local copy is kept, otherwise licence verification and reproduction have no basis.

During training, the processor replaces each \`type:image\` block with a special token and calls the vision encoder to turn real pixels into visual tokens. The JSONL contains no pixels; it only declares where the image sits. When conversion binds an image to the wrong instruction, the defect enters the training signal. The remaining rules carry over unchanged: the last message must be an assistant turn, the system prompt must stay identical across rows, and each line must hold one complete JSON object without internal newlines.

## Defects in the image-text relationship

Text errors are usually visible: spelling, facts and format. Image-text errors hide in the relation between image and text and often appear only after training, when the model produces a strange answer.

| Problem | Symptom | Cost |
|---|---|---|
| Misalignment | Text describes image A while the file is B | The model learns that image and text need not correspond |
| Blur or low resolution | Small images, heavy compression, illegible text | OCR-type ability fails to develop |
| Near-duplicates | Burst shots, repeated references to one image | Inflated training set, distorted evaluation |
| PII | Faces, licence plates, badges, chat logs | Privacy incident, hard to remove after training |
| Unclear licence | Unknown provenance or restricted commercial terms | Legal exposure; the dataset may be withdrawn |
| Task mismatch | Generic captions used as instruction data | The model does not learn to answer questions |

Licensing risk appears repeatedly in public datasets. The once widely used \`lambdalabs/pokemon-blip-captions\` contained 833 Pokémon images with BLIP-generated captions and was taken down after a DMCA notice from The Pokémon Company International. The naruto dataset that some tutorials recommended instead had no licence field on its dataset card, and its images came from the fan wiki narutopedia.com. Reproducibility is not commercial permission; provenance and rights require row-level records, and a missing licence field on a dataset card is itself a warning.

Automatic captions introduce a different problem. Descriptions generated by models such as BLIP are not human-verified and retain machine blind spots, including incorrect counts and missing detail. A clean licence does not repair caption quality: generated text is a draft, not a ground-truth answer.

LLaVA-Instruct-150K also illustrates layered licensing. Its dataset card lists CC-BY-4.0 and adds OpenAI's terms of use because GPT-4 generated the content; at the same time, the LLaVA project README and website state CC BY-NC 4.0 and research-only use. The dataset card, project statement and model-provider terms do not fully agree, so licence review must read the body text and upstream project notes rather than the license field alone.

## Six-dimensional quality control and image leakage

| Dimension | Check | Passing bar |
|---|---|---|
| Image-text match | Inspect every pair manually; rank by CLIP similarity and review the lowest scores | Consistent topic, no swapped images |
| Resolution | A script prints width and height | Shortest side at least 384 px; text legible |
| Duplicates | Perceptual hashing for near-duplicates; merge repeated references | No near-duplicates in the training set |
| PII | Inspect each image for faces, identity documents and badges | Removed, or redacted with the method recorded |
| Licence | One provenance row per image: file, author, licence, URL | Traceable, with explicit commercial terms |
| Balance | Count images by content category | No single category above 60% |

When an image contains text, the first question is whether the model must read it. If so, the image must be sharp, uncropped and free of watermark occlusion. Blurry screenshots are the main failure source for OCR-type tasks, and the course-screenshot QA example depends on reading small text and layout.

Leakage is a separate track. VLMs have strong image memory: once an image appears in training, the model may reproduce a memorised answer at evaluation rather than interpret the image. The concern is the same as text validation discipline, with an extra constraint: text validation requires different questions, while image-text validation also requires different images. Three checks follow. Has every validation image stayed out of training in original, cropped or re-screenshotted form? Were burst shots from one event split across the two sets? Does the dataset card record that the training and validation image sets are disjoint?

Leakage inflates validation scores and fails on genuinely new images. Validation reflects generalisation only when both questions and images are unseen.

## Building and auditing a small dataset

The example continues with course-screenshot question answering. Images come from two sources: screenshots of course slides or handouts, which carry no copyright obstacle, and CC0 or CC-BY images from platforms such as Wikimedia Commons, whose attribution must be recorded in \`licenses.csv\`. Three rules are fixed before writing samples: answers rely only on visible content; information absent from the image is refused explicitly; images contain no faces or other PII.

\`\`\`text
vlmdemo/data/
├── images/           # t-001.png、t-002.png、……
├── train.jsonl       # 24 条
├── valid.jsonl       # 6 条
└── licenses.csv      # 每张图的来源与许可
\`\`\`

Build 24 training rows and 6 validation rows. Validation uses images that never appear in training, with one question per image, and difficulty rises from description to counting to relational judgement to refusal of out-of-image information. Each row is checked manually against the six dimensions, and 3–5 boundary samples ask about information absent from the image with an explicit refusal as the reference answer. Those samples teach the model to state that it cannot determine the answer.

\`licenses.csv\` has one row per image with the fields \`file,source,author,license,url,note\`. For self-captured screenshots, source is \`self-captured\` and licence is \`own\`. An image without a provenance record does not enter the dataset.

The checking script performs five tasks: parse each JSON line and validate top-level fields; confirm the last message is from the assistant; confirm each image exists with a shortest side of at least 384 px; confirm the training and validation image sets are disjoint; and summarise the licence distribution.

\`\`\`python
import json
from pathlib import Path
from PIL import Image

BASE = Path("vlmdemo/data")
for split in ["train", "valid"]:
    rows = [json.loads(x) for x in (BASE / f"{split}.jsonl").read_text().splitlines() if x]
    for r in rows:
        assert {"id", "image", "messages"} <= set(r), f"{split} 缺字段: {r.get('id')}"
        assert r["messages"][-1]["role"] == "assistant", f"{split} 末条非 assistant: {r.get('id')}"
        im = Image.open(BASE / r["image"])
        assert min(im.size) >= 384, f"图太小: {r['image']} {im.size}"
    print(split, len(rows), "schema 与图像检查通过")

tr = {json.loads(x)["image"] for x in (BASE / "train.jsonl").read_text().splitlines() if x}
va = {json.loads(x)["image"] for x in (BASE / "valid.jsonl").read_text().splitlines() if x}
assert not (tr & va), "泄漏:train/valid 图集存在重叠"
print("泄漏检查通过:train 与 valid 图集无交集")
\`\`\`

Each failure is fixed at the source: replace the image or capture it again instead of lowering the threshold, because the threshold is a commitment to image quality. The final deliverable is a dataset card recording provenance, authors, counts, licences, refusal-sample count, human reviewers and the six check results. A third party should be able to locate every image's source and licence from the card and see where the dataset is weak.
`;export{e as default};