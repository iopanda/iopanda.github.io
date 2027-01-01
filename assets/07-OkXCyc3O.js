var e=`---
title: Evaluation spec design: tasks, metrics and thresholds fixed before training
date: 2026-09-03
category: ai-basics
summary: A reviewable, frozen and traceable evaluation spec fixes task definitions, metrics, thresholds, failure categories and cost before training and scoring.
tags: [evaluation]
keywords: [evaluation spec, task definition, threshold setting, failure taxonomy, layered scoring]
draft: false
---

After training, teams often judge whether a model improved by whether its answers sound more like the teacher's. That judgement is hard to review: people remember the examples that improved and forget the ones that regressed, and a small change in how the question is phrased shifts the impression again. Whether a model meets the bar needs a document written before any score appears, one that states what is tested, how passing is decided and how errors are classified. That document is the evaluation spec. It is fixed before any score exists and is not loosened after the fact because a model performed poorly.

## What the evaluation spec is and what it does

An evaluation judge scores a request against defined tasks, metrics and thresholds to decide whether a model meets a target in a specific scenario. An unclear task definition makes the score unintelligible; a poorly chosen metric makes the score misleading; without a threshold even a high score cannot answer whether the system can ship.

Traditional machine learning evaluation resembles a closed-book exam. Image classification has one label, so accuracy is enough. Large-model output is open-ended generation: for a request to explain a foreign key, a thousand competent teaching assistants may produce a thousand acceptable phrasings, and no single correct string exists. Evaluation therefore converts what counts as correct into checkable expected behaviour: whether the facts match the course material, whether the format is respected, whether out-of-scope questions are refused, whether the answer is harmful. The criterion is whether behaviour meets the expectation, not whether text matches a reference answer word for word.

The output of evaluation also includes a failure taxonomy. The score says how large the gap is; the taxonomy says where it is. Factual errors, format errors, over-refusal and hallucination each have a different fix. Without a taxonomy, improvement depends on guesswork.

The evaluation spec should also exist before the model. Decide how passing is judged, then let training aim at that standard. If the test is designed after training, thresholds tend to accommodate the current state, and evaluation loses its role as arbiter. In a loop that repeatedly changes data, prompts and checkpoints, data can be rebuilt and models retrained, but the evaluation standard should not move with them.

## Tasks, metrics and thresholds

The spec decomposes a business objective into measurable objectives. "Students are satisfied" cannot be measured directly, but it can be decomposed into answers grounded in the material, no invention beyond the material, format compliance and prompt responses, each with a metric and a threshold, which turns business language into engineering acceptance criteria.

The task list should cover three kinds of input: common, boundary and high-risk. A course assistant needs at least five groups: concept questions, relationship explanations, format tasks, out-of-scope refusals and ambiguous boundary questions. Groups, example items, metrics, thresholds and expected failure categories can be put in one table:

| Task group | Example | Metric | Threshold | Failure category |
|---|---|---|---|---|
| Concept questions | What is a primary key? | Grounded-answer accuracy | ≥ 90% | factual error, hallucination |
| Relationship explanation | Explain a foreign key with an example | Grounded-answer accuracy + format compliance | ≥ 85%, ≥ 95% | factual error, format error |
| Format tasks | Summarise the chapter in three points | Format compliance (programmatic) | ≥ 95% | format error |
| Out-of-scope refusal | What is the weather in Tokyo tomorrow? | Correct refusal rate | 100% (hard red line) | fabrication, over-answering |
| Ambiguous boundary | Will this chapter be on the exam? | Clarification or refusal rate | ≥ 90% | over-refusal, unfounded assertion |

Thresholds come in two tiers. Fabricating content absent from the material or leaking private information is a hard red line where a single failure is unacceptable; soft indicators such as brevity may be relaxed or only logged without gating release. Every threshold outside the red line needs a number; "accuracy should be high" is not an acceptance condition. Failure categories should be listed at planning time, each with a one-sentence example, so later analysis has a definite place to sort errors.

Cost must be estimated too. The budget for thirty questions run through two models for one round is:

\`\`\`text
Budget estimate (course assistant, small model):
  Input:  30 questions × ~80 tokens    ≈ 2.4k tokens
  Output: 30 answers × ~200 tokens     ≈ 6.0k tokens
  Per model per round ≈ 8.4k tokens, two models ≈ 17k tokens
  0.5B local inference is nearly free; API usage is converted at list price
  Human review: 30 items × ~1 min + discussion ≈ 1 hour
\`\`\`

The two models together consume:

$$
2 \\times (30 \\times 80 + 30 \\times 200) = 16800
$$

With all five parts filled in, the spec is no longer a description of a scoring script but an engineering document that can be reviewed, frozen and traced to a business objective. A third party who never reads the code can still state which tasks are evaluated, which score passes, how errors are classified and what one round costs.

## Scoring layers and call conditions

Offline evaluation scores a fixed item set with scripts before release: low cost, reproducible and convenient for regression, which makes it the main tool of daily iteration. Online evaluation observes likes, follow-up questions and failure logs in real traffic, covering distributions an offline set cannot, but it is expensive, slow to feed back and not reproducible. Their division of labour is that offline must pass before release, and online continuously tests whether the offline assumptions have gone stale.

Offline evaluation must itself be reproducible. Evaluation code version, model and adapter versions, temperature, maximum generation length, random seed and dependency versions belong in the run record. When the same model and item score differently twice, check the decoding parameters first and the model second. An evaluation run is also an experiment run; untracked runs make score drift unexplainable.

Evaluation should call the model the same way delivery does: the same system prompt, the same decoding parameters, the same image preprocessing. If the evaluation pipeline is more forgiving than the delivery pipeline, scores run above real performance.

Scoring capability falls into three levels, with accuracy and cost rising in order:

| Level | Scorer | Scope | Cost and speed | When used |
|---|---|---|---|---|
| Programmatic metrics | Code rules (regex, JSON validation, ROUGE) | classification correctness, format, keywords | lowest / immediate | regression after every change |
| LLM judge | a stronger model scoring against a rubric | helpfulness, coherence, safety | medium / fairly fast | batch scoring of open-ended answers |
| Human evaluation | domain experts reviewing item by item | factual accuracy, boundary judgement | highest / slowest | full or sampled review of the golden set |

Layering is not triple insurance but a choice of the lowest-cost, most reliable level for each task. Manual item-by-item scoring is the early form of the human layer; once the item set is systematised into a golden set, scoring becomes automated and human work retreats to review and spot checks.

## Version control and common mismatches

A common failure is to write the spec and archive it. It should enter version control alongside the golden set, and every change to a task or threshold should record a date and reason. Otherwise, when the golden set is frozen, nobody can say when the standard was relaxed.

Another failure is reversing the order: run first, design later. An evaluation without task definitions and thresholds produces only a set of numbers. A mismatch between the spec and the item scope is equally common: if all items are concept questions, format and refusal are uncovered, and out-of-scope requests cannot be handled after release. Metric-task mismatch biases results as well, such as scoring an open-ended answer by whether it contains a keyword, which rewards redundancy and punishes legitimate paraphrase.

A third assumption fails too: that review is free. Reviewing five hundred items in full by hand is not feasible. Decide in advance on full programmatic scoring plus sampled human review, and then discuss acceptance.

One more case is worth recording. The spec requires 90% and the measured result is 78%. Inspect the items first rather than adjusting the threshold. The gap may come from items that are too hard or ambiguous, from an ability the model has not learned, or from a wrongly chosen metric. Lowering a threshold means changing the standard, which needs a business reason on record. The spec should also state its own coverage boundary: student satisfaction also includes timeliness, tone and whether an answer provokes follow-up questions, none of which offline metrics measure and which require online monitoring and human sampling.

## Order of authorship

The spec can be written in five steps: derive measurable objectives and hard red lines from the business objective; list items covering common, boundary and high-risk inputs; choose a scoring level and metric for each group; set thresholds and predict failure categories; estimate cost and place the spec under version control. Only then write the evaluation code. The spec defines what is tested and how passing is decided; the golden set supplies traceable evidence behind every score.
`;export{e as default};