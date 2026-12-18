var e=`---
title: Fine-tuning strategy and baseline design: routes, frozen evaluation, and a small-model pipeline
date: 2026-09-02
category: ai-basics
summary: Compares prompting, retrieval-augmented generation, and fine-tuning, explains that fine-tuning changes output tendencies, and shows how frozen evaluation questions produce a reproducible baseline.
tags: [model-fine-tuning, baseline]
keywords: [fine-tuning, retrieval-augmented generation, prompting, baseline evaluation, instruct model]
draft: false
---

Fine-tuning continues training on a pretrained model, applying limited parameter updates to shift output tendencies. It does not inject new knowledge or add retrieval: most linguistic and domain knowledge comes from pretraining, and fine-tuning redirects that knowledge toward particular formats, tones, and behavioral boundaries. Judging whether a fine-tune worked requires a reproducible pre-change score; without that reference, longer answers and a more confident tone are impressions rather than evidence.

This section covers the entry point of instruction tuning through three decisions: the boundaries between prompting, retrieval-augmented generation (RAG), and fine-tuning; what fine-tuning actually changes; and how ten frozen evaluation questions establish a baseline for a small open model. The same baseline is reused through data design, supervised fine-tuning, parameter-efficient fine-tuning, and preference alignment.

## What fine-tuning changes

A language model is a next-token predictor: given a prefix it scores every vocabulary item and repeats that step to produce a reply. A base model is trained on general text, so it can continue writing without having learned conversational conventions. An instruct model adds supervised fine-tuning and alignment on top, learning to answer requests in a dialogue format; Qwen2.5-Instruct is of that kind.

Give the string "what is a primary key" to an instruct model and the reply addresses the question. Give it to a base model and it more plausibly continues with a textbook passage. Fine-tuning sits between these behaviors, narrowing domain inputs toward a chosen response style, such as three-point answers for a course assistant. Because loss applies only to the answer tokens, format, structure, and tone are reinforced together. Parameter updates do not build a fact index: they cannot guarantee the correctness of new knowledge and do not provide live information. The mechanism explains why fine-tuning is strong on style, format, and refusal boundaries, and weak on adding facts or carrying fast-changing knowledge.

## Choosing among three routes

| Route | Purpose | Good fit | Cost or limit |
|---|---|---|---|
| Prompting | State requirements and a few examples in the input | Few task types; rules expressible in natural language | Long prompts consume context; capability ceiling |
| RAG | Retrieve material from an external store into context | Knowledge changes often; verbatim quotes required | Ceiling set by retrieval quality; added latency |
| Fine-tuning | Update parameters with examples | Behavior, format, or terminology must shift consistently | Depends on high-quality data; training cost |

The choice reduces to three questions: must behavior, format, or terminology change consistently; are verifiable high-quality examples available; and does the knowledge change often or require verbatim citations. All three point to fine-tuning; frequent knowledge updates and citation requirements point to RAG; rules describable in natural language with few task types are covered by prompting.

The routes usually coexist: prompting states per-request constraints, retrieval supplies the factual basis, fine-tuning fixes answer style and refusal patterns. Rollback cost belongs in the calculation. Fine-tuning writes behavior into weights, so a new domain implies retraining and re-evaluation, whereas prompt and retrieval configuration live in files and revert immediately. Under fast-changing requirements that cost typically exceeds the compute spent training.

## Freezing a baseline and designing the evaluation

Three quantities stay fixed: the questions, the system prompt, and the generation parameters. Change any one and two runs are no longer comparable. Disabling sampling (\`do_sample=False\`) removes randomness so the model is the only variable.

\`\`\`mermaid
flowchart LR
 A[Frozen evaluation questions] --> B[Base model baseline]
 C[Reviewed training examples] --> D[Fine-tuned adapter]
 D --> E[Same evaluation questions]
 B --> F[Compare item by item]
 E --> F
 F --> G[Keep, change data, or abandon]
\`\`\`

The evaluation set contains ten real course questions, at least two of them outside the provided material so refusal behavior is exercised. Label each output correct, wrong, unsupported, or malformed, and keep every input and raw output. Once frozen, the set is not edited; each later run compares on the same questions and parameters against a target written in advance, such as eight of ten answers following the three-point structure.

A more confident tone is not evidence of success. Tone can be imitated from training examples while factual correctness depends on other factors, and unfixed generation parameters add sampling noise to any comparison. Turning off \`do_sample\` excludes that noise. The baseline looks like paperwork, yet it is the only artifact that shows training changed anything.

## Validating the pipeline on a small model

The exercise uses \`Qwen/Qwen2.5-0.5B-Instruct\`, adapted into a course assistant that answers from provided course material and states that it does not know when no basis exists. The model is a practice target and must not sit behind high-stakes decisions. Before coding, read the model page for license, language support, memory requirements, and usage restrictions; being downloadable does not make a model free to commercialize or redistribute.

From the \`minigpt-course\` root of the previous stage, with the virtual environment active, run:

\`\`\`bash
mkdir -p finetune/{data,configs,src,runs,reports,eval}
pip install "transformers>=4.45" datasets accelerate peft trl
\`\`\`

On Windows PowerShell, \`mkdir\` with a comma-separated list creates the same six directories. Then create \`finetune/src/baseline.py\`:

\`\`\`python
from transformers import pipeline
model_id = "Qwen/Qwen2.5-0.5B-Instruct"
pipe = pipeline("text-generation", model=model_id, device_map="auto")
messages = [{"role":"system","content":"You are a course teaching assistant. Say you do not know when there is no basis."}, {"role":"user","content":"What is a primary key?"}]
print(pipe(messages, max_new_tokens=160, do_sample=False)[0]["generated_text"][-1]["content"])
\`\`\`

Run \`python -m finetune.src.baseline\`. The first run downloads weights. If memory is insufficient, use a smaller model or a cloud GPU instead of deleting the error message and declaring success. Record the full question, model ID, generation parameters, and raw answer in \`finetune/reports/baseline.md\`.

| Symptom | Action | Cause |
|---|---|---|
| \`401/403\` | Read the model page's access terms and sign in to HF | Access must be granted first |
| \`CUDA out of memory\` | Shorten the input or use a smaller model | Not enough VRAM; LoRA and QLoRA arrive later |
| Output reports \`cpu\` | Continue; training is slower | Normal device selection |

## Key points

- Fine-tuning shifts output tendency rather than stored knowledge; it suits style, format, and refusal boundaries.
- Route selection weighs behavioral stability, data quality, and knowledge churn, and includes rollback cost.
- A baseline freezes questions, system prompt, and generation parameters so the model is the only variable.
- Confident tone is not evidence; the evaluation needs a measurable target fixed in advance.
`;export{e as default};