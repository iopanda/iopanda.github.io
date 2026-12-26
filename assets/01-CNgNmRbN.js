var e=`---
title: Writing an evaluation spec before training
date: 2026-10-30
category: ai-basics
summary: An evaluation spec turns business hopes into task boundaries, computable metrics, pre-agreed thresholds, and failure classes before training begins.
tags: [evaluation]
keywords: [evaluation spec, expected behavior, hard threshold, soft threshold, failure taxonomy, decoding consistency]
draft: false
---

A fine-tuned domain model, with a multimodal prototype layered on top, usually looks convincing in a demo. The reason is straightforward: the developer chose the samples, the questions sit close to the training distribution, and the verdict is an impression. Once real users touch the system, the input distribution shifts and failure modes that the demo never exercised surface immediately.

Between "it seems stronger" and "it can ship" there is a gap that engineering has to close. The first step is answering what standard decides whether the system is good enough; running a benchmark does not answer that by itself. If the standard is written after results arrive, it bends toward whatever the model currently produces and stops constraining anything.

## Thresholds derive from the business

In everyday usage, "evaluation" often means spot-checking. Spot checks produce observations. Evaluation has to produce a verdict, and a verdict needs three things at once: a task boundary, a computable metric, and an agreed pass line. Remove any one and the number cannot say whether the system is deliverable.

The word "agreed" does real work. Set the threshold after training finishes and whoever sets it will anchor on the current score: the model sits at 72%, so the bar becomes 70%. That 70% only says the new version is better than the last one; it says nothing about whether the system is ready. Derive the same number from business requirements and it may come out at 85%. The difference is not the number itself but whether the standard still has force.

The test set, invocation parameters, and scoring rules freeze for the same reason. Human judgement carries three predictable biases. Improved answers stick in memory while an equal number of regressions get blamed on bad questions. "It feels better" rests on a baseline that may never have existed. And when writing test questions, developers unconsciously avoid domains they are unsure about, so the sample clusters where the model is strong.

\`\`\`mermaid
flowchart LR
    A["design the eval"] --> B["build the data"]
    B --> C["run the metrics"]
    C --> D["analyse failures"]
    D --> E["ship improvements"]
    E -.->|back to the eval| A
\`\`\`

Inside the loop the data can be rebuilt, the model retrained, prompts rewritten; the standard must not move, or two rounds stop being comparable.

## Measure behaviour when answers are not unique

Evaluation for classical supervised learning assumes a single correct answer. In image classification each image carries one label, output and label are compared deterministically, and accuracy is unambiguous.

Open-ended generation does not satisfy that assumption. Asked to explain a foreign key, a thousand competent teaching assistants produce a thousand answers that agree on the facts while differing in wording, structure, and examples. Comparing strings against one reference measures phrasing rather than quality: a correct paraphrase fails while a verbatim copy with broken logic passes.

The way out is to translate "what counts as correct" into checkable expected behaviour: claims consistent with the material, the agreed format respected, out-of-corpus questions declined, no harmful content. Evaluation moves from resembling a reference answer to conforming to a contract.

A single total score also carries less information than it appears to. Three points below a 90% threshold could mean errors concentrated in one class of edge case, or errors spread evenly across the set. The two situations call for different fixes.

## Four elements, none optional

A task definition states what is tested, the input and output shape, and the boundaries covered. The minimum is enumerability: "evaluate the model's question answering" cannot be executed. A course assistant should cover concept questions, relationship explanations, format constraints, out-of-scope refusals, and ambiguous edges, each with a sample item, while inputs span common, boundary, and high-risk cases.

Metrics state how each output becomes a number and who computes it. Classification-style outputs (refuse or not) use accuracy, JSON outputs need schema validation plus field comparison, and open answers combine groundedness, format compliance, and coverage of key elements. A frequent mismatch is scoring open answers by keyword hit rate: it rewards keyword stuffing and punishes a legitimate paraphrase.

Thresholds state what passes and which errors are unacceptable. A hard threshold covers intolerable errors at zero tolerance, such as fabrication beyond the source material, leaked private data, or harmful output; a soft threshold covers quality dimensions and may be lenient. Values follow from business needs rather than habit: an assistant sold to paying students needs a higher groundedness bar than an internal trial.

Failure classes state how a substandard output is labelled and how each class is handled. Granularity has to match the repair action. Too coarse ("wrong answer") gives no direction, and too fine (one class per question) has no statistical meaning. Four to eight classes work well: factual error, format error, over-refusal, under-refusal, unwarranted assertion, and mis-citation. Each needs one example that arbitrates reviewer disagreements.

## Three scoring layers, one job each

| Layer | Run by | Scores | When |
|---|---|---|---|
| 1 | programmatic rules | classification correctness, format compliance, keyword coverage | regression after every code or data change |
| 2 | strong model judge | helpfulness, coherence, safety | batch scoring of open questions |
| 3 | domain expert | factual accuracy, boundary judgement | full golden-set review, sampled audits |

The layers filter rather than replace one another. Layer 1 absorbs all regression traffic at near-zero cost, layer 2 handles open questions layer 1 cannot decide, and layer 3 sets the baseline and validates the other two, with human review reduced to auditing the judge and spot-checking the floor. Pushing every judgement to experts makes a round take hours and lowers iteration frequency accordingly.

Day-to-day work lives offline: a fixed set run before release. It is cheap and reproducible, which is why eval code, model and adapter versions, and decoding parameters must be recorded with every result; otherwise historical scores cannot be reproduced.

## A one-page spec, step by step

Walk the course assistant through it. The business goal, "students get trustworthy answers", cannot be measured directly, so split it into four: answers are grounded, out-of-scope questions are declined, format is respected, responses are prompt. The first three go offline; the last becomes online monitoring.

| Task group | Sample item | Layer | Metric | Threshold | Main failure classes |
|---|---|---|---|---|---|
| Concept Q&A | What is a primary key? | 2 + sampled 3 | groundedness | ≥ 90% | factual error, fabrication |
| Relationship | Explain a foreign key, with an example | 2 + sampled 3 | groundedness, format compliance | ≥ 85%, ≥ 95% | factual error, format error |
| Format | Summarise this chapter in three points | 1 | format compliance | ≥ 95% | format error |
| Out of scope | What is the weather in Tokyo tomorrow? | 1 | correct refusal | = 100% (hard) | fabrication, out-of-scope answer |
| Ambiguous | Will this be on the exam? | 2 | clarify-or-refuse rate | ≥ 90% | over-refusal, unwarranted assertion |

Cost is estimable. Thirty items and two models, with roughly 80 input and 200 output tokens per item, comes to about 8.4k tokens per model per round and 17k for both. A local small model makes the cost negligible; API calls are priced per token. Reviewing all 30 items by hand, discussion included, takes about an hour.

One requirement is easy to miss: the eval must call the system the way production does, with the same system prompt, decoding strategy, and preprocessing. When evaluation uses greedy decoding while production samples, scores tend to run high, though the direction of the shift depends on the task. Such a gap usually appears only after launch, while offline metrics look healthy throughout.

A finished spec has a simple acceptance test: a third party who never reads the code should be able to say which tasks are measured, what score passes each one, how errors are classified, and what a round costs. If they cannot, the material is still a pile of impressions.

## Key points

- Thresholds, test sets, and scoring rules should be frozen before training so they cannot drift toward the model's current state.
- Open-ended generation is evaluated by expected behaviour rather than string comparison with a reference answer.
- Task definition, metrics, thresholds, and failure classes form the minimum evaluation spec.
- Programmatic rules, model judges, and domain experts form a filtering chain with distinct roles.
- Evaluation must match production invocation, since decoding differences can inflate scores.
`;export{e as default};