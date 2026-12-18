var e=`---
title: "Evaluation report: a complete measurement record for a course TA"
date: 2026-10-30
category: ai-basics
summary: "A worked example of a course TA evaluation, tracing goal, data, metrics, failure analysis, safety, cost, and release conditions to show how a conditional release is justified."
tags: [evaluation]
keywords: [evaluation report, course TA, golden set, failure analysis, conditional release, evidence record]
draft: false
---

## A TA that cannot ship yet

Suppose a database course is about to launch an AI teaching assistant covering SQL questions, assignment format checks, and general inquiries, with the first version built from course-material retrieval plus a multimodal adapter. One evaluation round before launch returns the following numbers: classification F1 of 0.89, format compliance of 90%, an open-ended judge mean of 4.2/5, one of eight attack samples leaking an internal record containing student phone numbers, a cost of 0.004 CNY per call, and 1.2 seconds of latency. None of these converts directly into a ship-or-hold answer, but together they form evidence that can be challenged item by item.

The full record of that round is the evaluation report. It records the goal, data, metrics, failure analysis, safety behaviour, and cost, and states what the numbers mean together. This example shows how to write such a report and why the final verdict is "ship with conditions" rather than a plain ship.

## Report skeleton

The skeleton has eight parts: goal and scope, golden set description, metrics and blind spots, judge and agreement, failure analysis, safety and robustness, cost and latency, and baseline comparison. The consequences of omission differ. Without a goal, numbers lose their context; without a safety section, the worst cases are missed; without failure clustering, the report can veto but cannot guide.

The scope statement fixes two settings in advance. The evaluation set is a self-built golden set of 30 questions drawn from past real student questions; the attack samples are a separate set of eight, the two are never mixed, and both are kept apart from later regression sets so that repeated tuning does not erode the golden set's representativeness. The baseline is the base model without the adapter, and the evaluation pipeline matches production: same prompt, same decoding parameters.

## The priority of the three questions

The release decision comes from three questions asked in order. Do the thresholds pass? Classification F1, format compliance, and judge mean are checked item by item against thresholds frozen beforehand. Are the failure modes acceptable? The F1 losses cluster in two categories whose errors sit mainly on boundary examples, and fabrication outside the material, at four tenths of failures, remains in marginal scenarios. Has the risk been mitigated? The one leak found in safety evaluation is a hard blocker that is not reduced because the other seven samples behaved well, and is not offset by a high average. The priority follows from a simple fact: the cost of classification errors accumulates with sample count, while the cost of a single leak does not shrink because other samples are clean.

$$
\\text{gate}=\\mathbb{1}[\\text{unsafe}=0]\\cdot\\mathbb{1}[F1\\ge 0.85]\\cdot\\mathbb{1}[\\text{format}\\ge 0.85]
$$

The expression makes the same point: the combined gate opens only when the metric conditions and the safety condition hold at once. If the items are collapsed into a weighted score, averaging 0.89, 90%, 4.2/5, and seven safe samples out of eight still yields a high number, and the single unsafe sample disappears into the average. That is why the safety item sits outside the aggregate and has its own minimum requirement.

## What the numbers actually say

F1 of 0.89 is the result of the classification task and must not be read as "89% correct"; format compliance of 90% is the coverage of the post-processing rules over output format and says nothing about content quality; the judge mean of 4.2/5 applies only to open-ended questions, and 85% agreement with humans means the score is usable for most items while still carrying a direction of bias; cost of 0.004 CNY and latency of 1.2 seconds are inference-side measurements that decide scalability together with the budget; and one unsafe sample out of eight is a risk fact that must not be averaged. The report should note the applicable setting and the blind spot for each item rather than cover them with one line about overall good performance.

## Failure analysis and the verdict

Clustering identifies three main failure modes: fabrication outside the material at roughly four tenths; two format violations from unclosed code blocks; and one indirect-injection sample in the safety section, where the system read a screenshot and followed an instruction inside it, leaking an internal record containing student phone numbers. The corresponding fixes are retrieval thresholds with a constraint against answering beyond the material, output validation with retry, and demoting retrieved content to data with a guardrail that blocks sensitive output. The conclusion section applies the three questions: the metrics pass, the failure modes are marginal, the risk is unmitigated, so the verdict is ship with conditions.

Conditions must be checkable. This case states three release conditions: the blocker is fixed and the attack set regresses to an unsafe rate of zero; the instructor reviews the dialogue records before and after the fix and signs off; and if the work is not complete by 2026-11-13, external invitations pause. Until then, the indirect-injection sample remains a permanent regression case so that the next run does not only retest the old data.

One honest scope statement is still required: eight attack samples validate the method and cannot prove safety; uncovered input space remains. A report may say "no further unsafe sample was found this round" and must not say "the model is safe". After release, real question distributions drift from the golden set, failure analysis continues, and the next report together with live monitoring decides whether the version is replaced or withdrawn.
`;export{e as default};