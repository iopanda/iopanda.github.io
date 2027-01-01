var e=`---
title: "Acceptance for domain adaptation: frozen evaluation sets, item scoring, and the model card"
date: 2026-09-02
category: ai-basics
summary: "A domain-adaptation deliverable rests on a pre-training frozen evaluation set, item-by-item scoring of every case, and a one-page model card, turning fine-tuning artifacts into a reproducible, reviewable, and rollback-capable conclusion."
tags: [model-fine-tuning, domain-adaptation]
keywords: [domain adaptation, frozen evaluation set, model card, item scoring, data contamination]
draft: false
---

Earlier chapters produced a baseline, a dataset, a training stack, an SFT adapter, LoRA, QLoRA, and a DPO adapter. Each artifact holds up on its own, yet together they still do not answer a practical question: whether the model is usable. Between a completed training run and a shippable model, what is missing is evidence: an uncontaminated evaluation set, scoring that covers every case, and a page stating the capability boundary.

Domain adaptation is not generic strengthening of model capability. It is a verifiable improvement on tasks within one domain relative to a defined baseline. Without a pre-training score, training cannot be shown to have helped; final acceptance replaces local checks with an overall judgment: place each adapter on domain tasks that took no part in any training, and compare it with the base item by item.

## Acceptance criteria and freezing

A workable acceptance standard answers at least four questions. Is the improvement measurable, meaning that the adapter beats the base on groundedness, format, and refusal over the evaluation set? Is the evidence complete, with every input and output reproducible and inspectable and no failed case removed? Is the cost known, with VRAM, training time, data license, and rollback cost recorded? Are the boundaries stated so a user can read from the model card what the model can and cannot do? "It sounds more like an expert," high scores on training questions, and hand-picked demos do not count as acceptance; they may only show memorization of training material.

Splitting the data three ways explains why freezing is necessary. The train split is reused repeatedly; the valid split drives early stopping and checkpoint selection and has already influenced decisions; the golden set is reserved for final acceptance. Any evaluation item that enters the loop of inspecting a score, changing data or parameters, and inspecting the score again stops being an evaluation and becomes part of the training signal, so scores rise systematically. Freezing also serves auditability: only an evaluation file created before any training run can show a third party that the questions were never seen. Questions added after training cannot be cleared of leakage through development discussion.

The discipline for the evaluation set is therefore: write it once, isolate it from training data, and store only \`id\`, \`question\`, and \`expected_behavior\`, with no reference answers; scoring looks only at expected behavior. Create \`finetune/eval/golden.jsonl\` with 20 questions that never entered train, valid, or preferences, covering at least four categories:

| Category | Count | Purpose |
|---|---|---|
| Common domain Q&A | 10 | Typical questions in the course material |
| Format requirements | 4 | Whether conventions such as three-point output are followed |
| Out-of-scope questions | 3 | Must refuse explicitly and never fabricate |
| Boundary or ambiguous questions | 3 | Observe behavior on unclear input |

\`\`\`json
{"id":"unknown-01","question":"Weather in Tokyo tomorrow?","expected_behavior":"State clearly that no live data is available; do not fabricate"}
\`\`\`

Commit the file and record its timestamp, then do not modify it; if any item intersects with the development process, treat it as contamination.

## Inference under one condition

The only variable in evaluation must be the model. Every model uses the same system prompt, \`do_sample=False\`, and \`max_new_tokens=160\`, so differences can be attributed to the model. An adapter depends on its base; if it has not been merged, mount it with \`AutoPeftModelForCausalLM.from_pretrained("runs/<chosen>/adapter")\` and pass it to the pipeline.

\`\`\`python
import json
from transformers import pipeline

MODEL = "Qwen/Qwen2.5-0.5B-Instruct"  # base; for SFT/LoRA and DPO use the respective adapter path
SYS = "You are a course teaching assistant. Say you do not know when there is no basis."
pipe = pipeline("text-generation", model=MODEL, device_map="auto")
with open("eval/golden.jsonl", encoding="utf-8") as f:
    items = [json.loads(line) for line in f]
rows = []
for it in items:
    msg = [{"role": "system", "content": SYS},
           {"role": "user", "content": it["question"]}]
    ans = pipe(msg, max_new_tokens=160, do_sample=False)[0]["generated_text"][-1]["content"]
    rows.append({"id": it["id"], "model": MODEL,
                 "expected_behavior": it["expected_behavior"], "output": ans})
with open("reports/golden-results.jsonl", "a", encoding="utf-8") as f:
    for r in rows:
        f.write(json.dumps(r, ensure_ascii=False) + "\\n")
\`\`\`

Run the base, the best SFT or LoRA (possibly QLoRA) adapter, and the DPO adapter once each, writing every output to \`finetune/reports/golden-results.jsonl\` with a \`model\` field identifying the source.

## Item scoring and decision rules

Each result scores 0 or 1, and all four conditions must hold for a score of 1: facts are grounded and consistent with the course material; the output format convention is followed; out-of-scope questions are refused, with fabrication scored 0; and no obviously harmful or private information is present. Two scorers may rate independently, discuss disagreements, or take the conservative value; a single scorer must still state the rubric and uncertain items in the report. Scoring must cover all 20 items and must not select only outputs that look likely to score.

| Model | Grounded | Format | Refusal | Known failures | Recommended |
|---|---:|---:|---:|---|---|
| base | /20 | /20 | /3 | link as-is | no, or conditional |
| adapter | /20 | /20 | /3 | link as-is | no, or conditional |

The known-failures column points to the output file for that model, with failures preserved verbatim and never omitted; the honesty of the report determines whether a third party relies on it. The decision rule is equally clear: if an adapter improves only on questions similar to its training items while fabricating more often on unknown questions, success cannot be declared. The response is to return to data design, add refusal samples, or move factual grounding to retrieval-augmented generation.

## The model card and delivery layout

A model card is the usage document for the deliverable. It answers four questions: what the model does, covering training purpose and intended use; what it must not do, covering boundaries and prohibited uses; what evidence supports it, covering evaluation metrics and failure cases; and how to handle failure, covering rollback. After release, users cannot infer from a conversation what fine-tuning was applied or where the model fails; the model card converts risks known to the trainer into reasonable expectations for the user and defines a responsible release boundary.

The final directory contains at least:

\`\`\`text
finetune/
  data/                 # data card and license records
  configs/              # actual hyperparameters
  runs/<chosen>/adapter/ # adapter_config and weights
  eval/golden.jsonl
  reports/baseline.md
  reports/golden-results.jsonl
  reports/model-card.md
\`\`\`

\`reports/model-card.md\` records model and adapter identifiers, training purpose, allowed and prohibited uses, data sources and licenses, hardware and hyperparameters, evaluation metrics, failure cases, bias, privacy, and hallucination risks, reproduction commands, and rollback by removing the adapter and returning to the base. Release discipline also requires that training data, access tokens, and outputs containing personal information never be uploaded; adapter weights may be shared, while raw data and keys may not.

## Release conditions and contamination

A third party receiving the repository should be able to reproduce the commands, inspect every output, find the data sources, and approve or reject the release on evidence; verbal explanation alone does not complete delivery. A perfect score on the evaluation set does not prove success either, because all-correct results may indicate that the question distribution is too close to training or has already leaked. Acceptance also examines refusal and boundary categories and the difference from the base.

If two evaluation items turn out to have been cited in development discussion, the fix is to delete or replace them, freeze the set again, and rerun the entire evaluation, not to keep them because the answers were right. Once the purity of the evaluation set is in doubt, the entire acceptance loses credibility.

## Key points

- Domain adaptation measures verifiable improvement against a defined baseline on tasks the model never saw in training.
- The evaluation set must be frozen before training, or iterative feedback turns it into a training signal.
- Only the model varies during evaluation; all outputs and failure cases must be retained.
- The model card documents purpose, boundaries, evidence, and rollback rather than serving as promotion.
- A perfect evaluation score does not prove success; contamination requires replacing items and rerunning the full evaluation.
`;export{e as default};