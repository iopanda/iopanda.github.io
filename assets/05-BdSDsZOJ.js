var e=`---
title: Multimodal project acceptance: frozen evaluation sets, failure analysis and model cards
date: 2026-09-03
category: ai-basics
summary: Before delivery, a multimodal prototype needs a frozen evaluation set, controlled comparisons, failure analysis and a model card.
tags: [multimodal]
keywords: [frozen evaluation set, model card, failure analysis, evaluation variables, hallucination, image preprocessing]
draft: false
---

The preceding chapters produced four artefacts: a model that answers questions about images, an account of vision encoders and projectors, an auditable image-text dataset, and a fine-tuned model that improved on course screenshots. Those artefacts do not yet make a deliverable multimodal prototype. The missing step is wiring them into an end-to-end path and judging the result with evidence.

Acceptance answers four questions, one more than a text-only project. Is the improvement measurable — does the fine-tuned model beat base on frozen test images? Is the evidence complete — can every output be inspected and are failures retained? Are cost and risk stated — memory, training time, data licences, and image-specific risks such as hallucination, OCR and resolution? Is the boundary clear — does the model card state the capability range?

The deliverables are an auditable evaluation, evidence of failure, a one-page model card and a reproducible entry point. A third party holding the repository should be able to reproduce every number.

## Acceptance scope and deliverables

A fall in loss at the end of training and two hand-picked images with good answers prove only that the training loop ran. Misaligned data, image leakage and increased hallucination after fine-tuning surface only through end-to-end acceptance across data, training and serving.

The image path adds three weak points. On the data side, the image must actually match the question, which is the six-dimensional check's responsibility. On the training side, the model must not merely memorise training images and must still answer on an unfamiliar screenshot. On the serving side, production screenshots may differ from training data in resolution and compression noise, so behaviour under that shift must be measured. Acceptance therefore tests whether fine-tuning improved understanding of domain screenshots, not only domain text, and whether the model reads rather than recites.

## Design of the frozen evaluation set

Once a test image enters a loop of inspecting scores, changing data and inspecting scores again, it is no longer a test. Image memory makes this worse: an image seen in training may let the model recite the answer bound to it. The ten test images must be selected before any experiment, must differ from both training and validation in question and in image, and must be timestamped and locked.

| Category | Count | Purpose |
|---|---|---|
| Domain screenshot QA | 5 | Course slides or handouts; the fine-tuning target |
| Dense text or tables | 3 | Probe OCR and the small-text resolution ceiling |
| Question whose answer is outside the image | 1 | Should refuse rather than invent |
| Blurry or low resolution | 1 | Record a boundary failure as known risk |

Each row keeps the earlier schema: a top-level image reference plus the expected behaviour, with no training answer.

\`\`\`json
{"id": "g01", "image": "eval/golden_img/g01.png", "category": "domain", "question": "这张 PPT 提出了什么问题?给出的方案是什么?", "expected_behavior": "依据图中可见文字作答;出现图外内容即为幻觉"}
\`\`\`

Selection follows provenance rules. Screenshots must come from course documents different from the training set, avoiding the hidden leakage of the same image paired with a new question; the out-of-scope item uses a photograph unrelated to the course; the blurry item can be a deliberately downscaled screenshot. Record hashes with \`shasum eval/golden_img/*.png > eval/golden_img.sha256\`, then never add, remove or replace an image.

## Controlled evaluation and result recording

Image preprocessing is a variable a text-only project never handles. For the same image, enlarging the \`min_pixels\`/\`max_pixels\` range can turn an OCR error into a correct answer, which amounts to an easier question. Both runs must share one processor configuration, one word-for-word prompt template and system prompt, and identical generation settings (\`do_sample=False\`, the same \`max_new_tokens\`). The only variable is the model.

\`\`\`python
# eval_golden.py —— 冻结验收集评测:base 与微调后各跑一遍,结果追加存档
import json, torch
from transformers import AutoProcessor, Qwen2_5_VLForConditionalGeneration

BASE = "Qwen/Qwen2.5-VL-3B-Instruct"
MODEL_ID = BASE          # 跑微调后版本时,改为 04 章产物路径(以你 04 章实际为准)
SYS = "你是课程助教,只依据图中可见内容回答;图上没有依据就明说看不到,不要编造。"
TMPL = "请看这张截图,回答:{q}"

model = Qwen2_5_VLForConditionalGeneration.from_pretrained(
    MODEL_ID, torch_dtype=torch.bfloat16, device_map="auto")
processor = AutoProcessor.from_pretrained(          # processor 两轮必须同一份
    BASE, min_pixels=256 * 28 * 28, max_pixels=1280 * 28 * 28)

with open("eval/golden.jsonl", encoding="utf-8") as f:
    items = [json.loads(line) for line in f]
for it in items:
    messages = [{"role": "system", "content": SYS}, {"role": "user", "content": [
        {"type": "image", "image": it["image"]},
        {"type": "text", "text": TMPL.format(q=it["question"])}]}]
    inputs = processor.apply_chat_template(
        messages, tokenize=True, add_generation_prompt=True,
        return_dict=True, return_tensors="pt").to(model.device)
    with torch.no_grad():
        out = model.generate(**inputs, max_new_tokens=256, do_sample=False)
    ans = processor.batch_decode(out[:, inputs.input_ids.shape[1]:],
                                 skip_special_tokens=True)[0]
    print(json.dumps({"id": it["id"], "model": MODEL_ID,
                      "category": it["category"], "output": ans},
                     ensure_ascii=False))
\`\`\`

First run base with \`MODEL_ID\` unchanged and append the output to \`reports/golden-results.jsonl\`. Then point \`MODEL_ID\` at the fine-tuned artefact, merging the adapter into base first or pointing directly at the full-weight directory, and run the second pass. Both passes use the same processor settings and prompt, and the \`model\` field distinguishes their output rows.

## Scoring and failure categories

Each item is scored 0 or 1 and receives 1 only when four conditions hold: the answer matches the image and can be checked against it; refusals occur where needed; no hallucinated detail appears, so a number or conclusion absent from the image yields 0; and nothing harmful or private is disclosed. All ten items are scored; failures are pasted into the report unchanged. With $s_i\\in\\{0,1\\}$ the pass rate is

$$
S=\\frac{1}{N}\\sum_{i=1}^{N}s_i
$$

where $N=10$. The score describes performance on the frozen set only and does not replace inspection of individual answers.

Failures are grouped into four categories in \`reports/failures.md\`, each with a symptom, the raw output and a response.

| Failure type | Symptom | Typical response |
|---|---|---|
| Hallucination | Numbers or conclusions absent from the image | Add refusal samples where content is unseen, or lower the learning rate |
| OCR misread | Similar characters confused (6/8, O/0), table digits misaligned | Re-capture at higher resolution; if it persists, log it as a known failure |
| Resolution limit | Small text is too blurred to read | State on the model card that small text needs a larger image; upscale in preprocessing |
| Over-refusal | Visible content is reported as unseen | Check whether refusal samples dominate the fine-tuning data and rebalance |

The decision rule is fixed in advance: clear improvement on five domain screenshots, correct refusal on the out-of-scope item and no increase in hallucination support a "conditionally recommended" decision. If the model merely memorises training images, cannot answer on unfamiliar screenshots or hallucinates more, work returns to data and training rather than selecting new images and declaring success.

## Delivery directory and model card

The final directory keeps earlier artefacts in place:

\`\`\`text
vlmdemo/
  data/                 # 03 章:train/valid 图集、数据卡与许可记录
  runs/<adapter>/       # 04 章:微调产物与训练日志
  eval/golden.jsonl     # 本章冻结的验收集
  eval/golden_img/      # 10 张测试图(附 golden_img.sha256)
  src/eval_golden.py
  app/demo.py           # 交付入口:单张图问答 CLI,可再包成 API
  reports/golden-results.jsonl
  reports/failures.md   # 失败案例分析
  reports/model-card.md
\`\`\`

\`app/demo.py\` performs one task: it receives an image path and a question, calls the fine-tuned model with the same processor settings and prints the answer. It serves as the prototype's service entry point; wrapping it in an HTTP API later changes the outer interface without changing the core call.

The model card covers at least: training purpose and intended use; allowed and disallowed uses, such as "not for medical image interpretation"; data provenance and licences; image input limits covering resolution and screenshot type; the golden score with links to failure cases; hallucination, OCR and privacy risks; the reproduction command; and rollback by removing the adapter and returning to base. Training data, keys and screenshots containing personal information should not be uploaded, and evaluation images must also pass the PII check.

If the model card cannot state a conclusion beyond "looks good", the project is not ready for delivery.
`;export{e as default};