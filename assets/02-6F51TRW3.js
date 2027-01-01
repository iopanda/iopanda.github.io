var e=`---
title: Instruction dataset design: supervision signal, role structure, and review boundaries
date: 2026-09-02
category: ai-basics
summary: Explains that SFT loss covers only assistant answers, defines the role of system, user, and assistant messages, and argues why model-generated answers cannot enter training unreviewed.
tags: [model-fine-tuning, instruction-data]
keywords: [supervised fine-tuning, instruction dataset, chat template, data review, overfitting]
draft: false
---

Thirty training examples and ten validation examples will not turn a model into a database expert, yet they can prove that a training pipeline runs and can also overfit the model. Dataset quality sets the ceiling on behavior, so the central question is not volume but the structure, provenance, and review of each sample.

This section covers the loss span of supervised fine-tuning (SFT), the role and content structure of a chat sample, the review rules for small datasets, and the risk of training directly on model-generated answers.

## The objective and loss span of supervised fine-tuning

Pretraining and SFT share the same objective: cross-entropy on the next token. They differ in the shape of the data and the span over which loss is computed. Pretraining consumes large amounts of raw text and computes loss at nearly every position, giving the model language ability and general knowledge. SFT consumes conversation samples and computes loss only on the assistant answer tokens; system and user text is read as context.

| Stage | Input | Loss span | What the model learns |
|---|---|---|---|
| Pretraining | Huge internet corpora | Nearly every token | Language, knowledge, continuation |
| Supervised fine-tuning | A small set of conversations | Assistant answer only | Format, tone, behavioral boundaries |
| Inference (no training) | User message | None | Samples output from learned tendencies |

A sample passes through training as follows:

\`\`\`mermaid
flowchart LR
    A["system rules (read-only, no loss)"] --> T["Concatenated into one token sequence"]
    B["user question (read-only, no loss)"] --> T
    C["assistant answer (supervision target)"] --> T
    T --> P["Model predicts the next token, token by token"]
    P --> L["Cross-entropy computed only on the assistant span"]
    L --> U["Parameter update: reinforce how to answer"]
\`\`\`

Because loss is applied token by token across the answer, its structure, tone, and mistakes are reinforced equally, so data review sets the quality ceiling. Parameter updates do not store question-answer pairs; they adjust weights so similar inputs tend to produce similar phrasing. Wrong answers, contradictory rules, and private text are therefore learned just as faithfully. Review before training costs far less than repair after it.

## Sample structure and role division

A chat sample is a \`messages\` array whose entries carry role and content.

The system message carries identity and behavioral boundaries, such as "course teaching assistant; refuse when there is no basis," and acts as a rulebook in force throughout. Rules across a batch must agree; contradiction leaves the model no way to pick a priority. The user message states the task and supplies context. The answer must stay out of the question, or the supervision signal degenerates into repeating the question. The assistant message is the expected reply and the only supervised span, so it must be the last entry; otherwise the sample has no prediction target.

The model reads not JSON text but the token sequence the tokenizer renders from the chat template, with each role wrapped in special markers. Conversion details are checked in the next stage; keeping the schema clean is enough here, since format errors become incorrect training signals silently.

| Field | Purpose | Common error |
|---|---|---|
| system | Fixed identity and boundaries | Contradictory rules within one batch |
| user | Task plus necessary context | Writing the answer into the question |
| assistant | Supervision target, the only loss | Last entry is not the assistant's |
| train/valid | Learn, then check generalization | Same question reworded across splits |
| content | Plain text of the message | Hand-writing role markers such as \`<\\|im_start\\|>\` |
| messages | Top-level array structure | Newlines inside an object, breaking line loading |

## Design rules for a small dataset

Thirty training and ten validation samples cannot make the model a domain expert, but they can prove the pipeline runs and can overfit. The goal of this unit is checkable behavior change, not a new expert.

The rules stay strict. Every sample passes four human checks: the question is clear, the answer is verifiable, the format is consistent, and no private information appears. Verifiable means the answer traces back to permitted course material or is an explicit refusal.

Boundary samples are added deliberately. A question such as "what is the weather in Tokyo tomorrow" pairs with "the course material does not provide live weather information." Learning to state ignorance depends on exactly such samples; few are needed, but some must exist.

Change one rule at a time. Improving format touches only format samples; teaching refusal adds only boundary samples. Several simultaneous changes make attribution impossible. Encyclopedic QA, chit-chat, translation, and sensitive text likewise should not share one unlabeled file, where uneven quality contaminates itself. LIMA supports this orientation: roughly one thousand carefully curated samples produced substantial alignment gains. A small set that is trustworthy and covers failure boundaries outperforms a large pile of unknown provenance.

## Risks of self-generated answers

Generating questions and answers in bulk and training on them looks cheap and skips review entirely. Model output is not ground truth; it is an unverified prediction. Using it as a supervision target lets the model evaluate its own output: confident hallucinations become fixed as correct knowledge, and the trained model states falsehoods more fluently.

Errors also compound. Training on a model's own outputs feeds sampling bias back in; the literature calls the resulting distribution drift model collapse, also described as a self-consuming loop. Without an external correct signal, error accumulates across generations instead of disappearing.

A third risk is compliance. Bulk generation bypasses license and privacy checks; output may retain traces of training data or invent fragments containing personal information, which the rules forbid in a dataset.

Model output still has controlled uses: knowledge distillation from a stronger teacher model, where candidate answers are reviewed individually, traced to sources, and checked for license compliance; or data augmentation followed by human spot checks. Both share one premise: model output is a draft candidate, not ground truth.

## Building and validating the data

The course assistant has three rules, fixed before any sample: answers rely only on permitted course material; when basis is missing, refuse explicitly rather than invent; no real student names, phone numbers, or customer data are collected.

Create \`finetune/data/train.jsonl\`, one JSON object per line with no internal newlines:

\`\`\`json
{"messages":[{"role":"system","content":"You are a course teaching assistant. Answer only from course content; say you do not know when there is no basis."},{"role":"user","content":"What is a primary key?"},{"role":"assistant","content":"A primary key is the column or set of columns that uniquely identifies each row in a table. Its values cannot repeat and cannot be NULL."}]}
{"messages":[{"role":"system","content":"You are a course teaching assistant. Answer only from course content; say you do not know when there is no basis."},{"role":"user","content":"What is the weather in Tokyo tomorrow?"},{"role":"assistant","content":"I do not know; the course material does not provide live weather information."}]}
\`\`\`

Write at least thirty training and ten validation samples, storing validation in \`finetune/data/valid.jsonl\`. The two splits must not be reworded versions of the same questions, or validation loses its discriminative power.

Check structure before loading:

\`\`\`python
import json
from pathlib import Path
for split in ["train", "valid"]:
    rows = [json.loads(x) for x in Path(f"finetune/data/{split}.jsonl").read_text().splitlines() if x]
    assert rows and all([m["role"] for r in rows for m in r["messages"]])
    assert all(r["messages"][-1]["role"] == "assistant" for r in rows)
    print(split, len(rows), rows[0]["messages"][-1]["content"])
\`\`\`

Run \`python -m finetune.src.check_data\`. A \`JSONDecodeError\` marks a malformed line; locate the line number and fix it instead of deleting the dataset, because deletion removes the problem that needed correction. The two assertions check that every message carries a role and that every sample ends with the assistant.

Deliver a data card recording sources, authors, counts, license, refusal count, and human reviewer, then read five random samples from each split. The value of thirty samples is that every answer traces back to permitted material or explicitly admits the lack of a basis.

## Key points

- SFT shares the next-token cross-entropy objective with pretraining, but loss covers only the assistant answer.
- The system message sets boundaries, the user message states the task, and the assistant message, always last, is the only supervised target.
- Thirty samples suffice to validate the pipeline and expose overfitting; each needs verifiability, traceability, and failure-boundary coverage.
- Self-generated answers are unverified and can amplify their own errors; they serve only as draft candidates subject to review.
`;export{e as default};