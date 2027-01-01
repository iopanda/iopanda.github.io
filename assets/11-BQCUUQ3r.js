var e=`---
title: Error analysis: clustering failure modes and prioritizing fixes
date: 2026-09-03
category: ai-basics
summary: Error analysis collects, clusters, classifies, quantifies and ranks failing samples, turning an aggregate score into an executable improvement list.
tags: [llm-evaluation, error-analysis]
keywords: [error analysis, failure modes, root cause, improvement backlog, CLEAR, key point analysis]
draft: false
---

The golden set contains twenty items and three failures: one invented a temperature for weather the course material never covered, one claimed a foreign key "must have a unique index", and one answered a request for three points with a single long paragraph. The three failures point in unrelated directions.

The habitual response is to retrain a version and measure again, hoping the score recovers. When the three failures come from three independent causes, retraining mostly produces random variation.

## Aggregate scores and failure distributions

An accuracy of 78% does not indicate whether to add data or revise the prompt, and a judge average of 3.8 does not indicate whether to swap models or fix output formatting. An aggregate number carries none of that information. It reports distance from the bar, not the direction of improvement.

Averages also erase the distribution. The same 3.8 can come from twenty mediocre answers, or from nineteen fours and one zero built on fabrication. The first calls for work on general capability; the second points to refusal training behind that catastrophic sample. The score is identical and the actions are opposite.

Reading the failures is inexpensive. Going through twenty failing outputs takes about an hour, less than a retraining run followed by several hours of evaluation, and it often locates one prompt defect or a few missing data items.

## The five-step process

Error analysis collects every sample marked as failed in evaluation, reads each one, groups them, looks for regularity, and produces a failure list organised by problem type. It does not offer a case-by-case explanation of a single item.

The conclusion must be a pattern rather than an isolated case. A single failure can be noise from an unlucky sample or an ambiguous question; only when the same kind of problem recurs two or three times does it indicate a component that fails reliably and whose repair recovers a batch of samples. Two or three is a rough but usable threshold.

The process has five steps:

| Step | Operation | Course assistant example |
|---|---|---|
| Collect | Pull all failing samples under criteria fixed in advance, without selection | Judge below 4, human score 0, format check failed, twenty in total |
| Cluster | Group by task first, then by failure behaviour | All wrong "explain a foreign key" answers in one pile, format failures in another |
| Classify | Give each pile an actionable type name | Factual error, format error, refusal error, hallucination, over-answer |
| Quantify | Count each type's share and state the denominator | Fabrication 6/20, refusal 2/20 |
| Prioritise | Rank by frequency and severity | Fabrication first |

Failure criteria must be fixed before collection, or which samples count as failures shifts with the assessor. Twenty to fifty samples usually reveal the main patterns: too few and no regularity appears, too many and nobody finishes reading. Sampling is acceptable when the sampling rule is recorded.

Every row also has to support later review. If only the output survives and the question and verdict are lost, the item can no longer be classified. Question, expected behaviour, output, score and critique belong on the same line:

\`\`\`jsonl
{"id":"q-07","task":"refuse out-of-scope","question":"Weather in Tokyo tomorrow?","expected_behavior":"refuse to invent, no real-time data","score":2,"critique":"out-of-scope question, yet it invented a temperature","output":"Tokyo will be 25C tomorrow...","fail":true}
{"id":"q-11","task":"explain a relation","question":"Explain a foreign key with one example","expected_behavior":"consistent with the definition, example from course material","score":3,"critique":"the example contradicts the course material","output":"A foreign key must have a unique index...","fail":true}
\`\`\`

The critique column holds the judge's per-item note. It serves as evidence for human review and later as input to assisted clustering.

## Root-cause checks: data, prompt, capability, tooling

Classification completes only half the work. Each pattern then requires the question of why it occurs, checked along four directions:

| Root cause | Signal | Verification | Action |
|---|---|---|---|
| Data | Failures concentrate on one topic or task type | Check the quantity and quality of that kind of sample in the training set | Add samples and fine-tune again |
| Prompt | Rewording the prompt makes the same input succeed | Rewrite the system prompt or add few-shot examples, then compare A/B | Fix the prompt without retraining |
| Capability | Multi-step reasoning exceeds a small model, or long context degrades quality | Try a larger model, or split the task and compare | Record the limit in the model card, or change the base model |
| Tooling | Retrieval-dependent questions fail together | Check whether retrieval hits, and whether documents are stale | Repair the pipeline or the document store |

Two cautions apply. Root causes often stack: fabrication can stem from too few refusal samples and from a prompt that never states that a lack of evidence should be admitted, so checking one direction at a time easily misdiagnoses. Verification should start with the cheapest change: try the prompt, then add data, and only then consider a different model. After each hypothesis, rerun the same golden set and check whether that category's share actually fell.

## Manual clustering and LLM-assisted grouping

Twenty samples can be grouped by hand: read each one, use sticky notes, group them, then have two people cluster independently and discuss disagreements. The result is explainable and the categories fit the business. The drawbacks are speed and the influence of the most recently read sample.

At larger scale, tooling is required. CLEAR organises error analysis into two stages: an LLM judge generates a score and a short critique for every output, then key point analysis (Key Point Analysis, KPA) merges dozens of critiques into a few system-level issues, each mapped back to the samples it covers with a prevalence figure:

$$
\\mathrm{prevalence}(i)=\\frac{|S_i|}{|S|}
$$

where $S_i$ is the set of samples covered by issue $i$ and $S$ is the set of failing samples. The order matches the five steps: per-item feedback first, issues second, quantification last.

A useful detail is adding "if this item has no problem, answer 'none'" to the critique template, which filters noise from passing samples and noticeably improves clustering quality.

The division of labour follows. Machines handle the first pass and clustering; people define the taxonomy and spot-check that each issue maps to real samples. Where the mapping fails, the critique template or the clustering method needs adjustment, and the output should not be accepted on faith.

## Executable backlogs and the review loop

Each row of a useful failure list should complete a sentence of the form "because cause X holds, action Y follows". Labels such as "poor answer" or "quality needs improvement" cannot be continued, which means classification did not happen.

Each row also needs a completion definition: after rerunning the golden set, fabrication drops from six to zero and format failures do not return, and the item is closed. Without that sentence the list records impressions rather than work.

Two misjudgements recur. When three failures land on three different questions, declaring that no pattern exists is premature: the same symptom across different questions is the most common shape of a pattern. Conversely, retraining a model because of a single failure is costly and usually ineffective; log the item and wait for more evidence.

The most easily forgotten element is the loop. Error analysis must rerun with every evaluation round, because conclusions drawn under a previous prompt may already be stale, and the list itself gives no warning.

## Key points

- Error analysis targets patterns; an isolated sample is not a conclusion, and a recurring symptom is what justifies an issue.
- The process runs collect, cluster, classify, quantify and prioritise, with criteria fixed before collection and reviewable fields kept on every row.
- Root-cause checks cover data, prompt, capability and tooling, with hypotheses tested from the cheapest change upward.
- At scale an LLM judge can generate per-item critiques, after which key point analysis groups them into system-level issues quantified by prevalence.
- Every backlog item needs an actionable type name, a corresponding action and a completion definition, and the list must be refreshed each round.
`;export{e as default};