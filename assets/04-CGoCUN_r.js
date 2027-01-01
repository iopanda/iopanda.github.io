var e=`---
title: Fine-tuning vision-language models: frozen vision encoders and language-branch LoRA
date: 2026-09-03
category: ai-basics
summary: Vision-language fine-tuning typically freezes the vision encoder, applies LoRA to the language branch, and restricts the loss to answer text.
tags: [multimodal, vlm-finetune]
keywords: [vision-language fine-tuning, LoRA, loss masking, visual tokens, catastrophic forgetting]
draft: false
---

A general vision-language model (VLM) is pretrained on large collections of natural images but does not know a particular domain's layouts, terminology or screenshot structure. It can often detect that a course slide contains content, or that an error screenshot includes certain field names, without producing an answer consistent with the domain's meaning. Fine-tuning uses a vetted set of (image, instruction, answer) samples to adjust how the model answers from images.

The procedure is structurally identical to text-only supervised fine-tuning: the objective remains next-token prediction, and training mainly shifts output distribution and answering tendency rather than adding knowledge. The input gains one path of visual tokens. The previous chapter showed that mismatched or low-quality image-text pairs are learned directly, so the data must already pass quality control.

| | Text-only SFT | VLM fine-tuning |
|---|---|---|
| Sample shape | Question-answer text | (image, instruction, answer) with an image content block in the user turn |
| Loss location | Answer tokens | Answer text tokens; image and padding labels are -100 |
| Scope of change | Language-model attention projections | Vision encoder frozen; LoRA injected into the language branch |
| Base example | Qwen2.5-0.5B-Instruct | Qwen2.5-VL-3B-Instruct |
| Processing | Tokenizer | Processor (tokenizer and image processor) |
| Tooling | TRL SFTTrainer | TRL SFTTrainer (\`processing_class=processor\`) |

## Freeze scope and training objective

Models such as Qwen2.5-VL have three parts: a vision encoder that converts pixels into patch features, a merger projector that aligns visual features with text space, and a language model that reasons and generates. The vision encoder is usually frozen. It already performs well on general visual features, while domain data often contains only a few dozen images. Unfreezing the vision encoder at that scale substantially raises overfitting and catastrophic forgetting risk: the model memorises a small set of samples and loses general visual ability. LoRA is injected mainly into the language branch's attention projections, \`q_proj\` and \`v_proj\`, so the language model learns to answer from visual tokens in the domain's terms.

LoRA represents a weight update through a low-rank factorisation. For a pretrained matrix $W_0\\in\\mathbb{R}^{d\\times k}$, the updated weight is

$$
W' = W_0 + \\frac{\\alpha}{r} B A, \\quad B\\in\\mathbb{R}^{d\\times r},\\ A\\in\\mathbb{R}^{r\\times k}
$$

where $r$ is the rank, $\\alpha$ is a scaling factor, and $A$ and $B$ are trainable matrices. Only the update receives gradients, so the number of trainable parameters and the adapter size stay far below full fine-tuning.

There are two routes for the projector. LLaVA-style two-stage training first trains the projector alone to align visual and text spaces; the single-stage TRL route keeps the vision side frozen and applies LoRA only to the language side, relying on small corrections in attention layers. This section follows the single-stage route. When domain layouts differ sharply from the pretraining distribution, the merger can be added to \`target_modules\` as a controlled alternative.

Fine-tuning changes answering behaviour; it does not add a new source of facts. Information absent from the image cannot be obtained by fine-tuning. The refusal samples retained in the previous chapter matter here: the model must learn to refuse explicitly when evidence is missing, otherwise hallucination persists. This is also why LoRA is preferable to a larger base model. A larger general model is still unfamiliar with domain terminology, while parameter and compute cost grow linearly. Parameter-efficient fine-tuning reduces behaviour adaptation to tens of megabytes of adapter weights and one consumer-grade GPU.

## Target-layer verification and LoRA configuration

The layer names actually present in the model must be confirmed before configuration; settings from another architecture should not be copied directly.

\`\`\`bash
python -c "from transformers import AutoModelForImageTextToText as A; m=A.from_pretrained('Qwen/Qwen2.5-VL-3B-Instruct'); print([n for n,_ in m.named_modules() if n.endswith('q_proj')][:4]); print([n for n,_ in m.named_modules() if n.endswith('qkv')][:2])"
\`\`\`

The output normally contains two families of names. Each language-model layer has \`q_proj\`, \`k_proj\`, \`v_proj\` and \`o_proj\`; the vision encoder uses a fused \`qkv\`. Consequently, \`target_modules=["q_proj","v_proj"]\` hits only the language branch and leaves the vision tower unchanged. If the names differ from expectation, the configuration must be adjusted rather than executed unchanged.

## Image preprocessing and loss masking

A processor combines a tokenizer and an image processor. The image processor resizes images within the model's constraints; Qwen2.5-VL uses min/max pixels for dynamic resolution while preserving aspect ratio, then normalises the image and splits it into patches as needed, emitting \`pixel_values\` and a position grid. Text is tokenised as usual, with markers such as \`<|vision_start|>\` inserted at image positions.

The \`{"type":"image"}\` block in the previous chapter's JSONL was only a declaration. Before training, real image objects must be placed into the messages and handed to the processor with the text. That ends the convention that the JSONL contains no pixels.

Loss masking is the other half. The sequence contains visual and text tokens, but supervision comes only from text. Image token and padding labels are set to the ignore index \`-100\`, and system and user messages are excluded according to configuration such as \`completion_only_loss\`. The model is never rewarded for predicting a visual patch correctly; loss measures how closely the answer follows the reference after the image has been seen.

## Training script and run checks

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

After running \`python -m vlmdemo.finetune.train_vlm\`, confirm three things: train loss falls, validation loss appears on schedule, and \`runs/vlm-lora-v1/\` contains the adapter and logs. Trainable parameters should be a very small fraction of the total, using the same reporting approach as text-only SFT. Parameter count is only a configuration check; the held-out set determines the result.

## Held-out evaluation and failure handling

Evaluation discipline follows the previous chapter: the six validation images have never entered training in any form. Base and adapter are placed side by side on those six unseen images and every answer is recorded, rather than selecting examples that improved.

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

Each answer is scored as correct, wrong or refused. Generation settings must be fixed with \`do_sample=False\`, and question and image must stay identical, so that differences can be attributed to fine-tuning. Validation loss and example answers should be read together: loss is the aggregate signal and the answers are local evidence.

Several failure modes recur. When memory is insufficient, switch to 4-bit QLoRA with \`BitsAndBytesConfig\` and the same LoRA settings, or move to a smaller base such as SmolVLM; 3B weights and activations still occupy memory, and the adapter saves only trainable parameters. If loss falls but validation answers do not improve, inspect the data: are questions too scattered, and can answers be guessed from text alone? At 24 examples, fine-tuning often learns only surface style. If loss is unusually high or fails to fall, check whether transformers and trl versions meet the model card requirements and whether images opened successfully, since a failed image load silently corrupts a sample. If small on-image text is still misread or hallucination remains, treat OCR and resolution as capability limits, increase screenshot resolution and review the refusal-sample share instead of expecting parameter tuning to remove the problem. When adapter output changes after an environment change, recover the base ID, transformers version and processor, because the adapter is only a weight increment $\\Delta W$ and must be stacked onto the same base.

Freezing the vision encoder, applying LoRA to the language branch and computing loss on text alone lets a few dozen image-text pairs shift a general VLM's output tendencies. Whether that shift constitutes image understanding is decided only by images the model has never seen.
`;export{e as default};