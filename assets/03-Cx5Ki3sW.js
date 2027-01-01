var e=`---
title: Closing the evaluation loop: datasets, annotations, and experiment comparison
date: 2026-09-04
category: ai-basics
summary: How Phoenix uses versioned datasets, human annotations, and experiment comparison to connect problem discovery with validated improvement.
tags: [framework, evaluation, observability, phoenix, evals, datasets]
keywords: [versioned datasets, human annotation, experiment comparison, regression validation, diagnostic loop]
draft: false
---

Rising offline evaluation scores and rising production complaints are not contradictory. The two measurements answer different questions: the score reports performance on questions the team wrote, while complaints report where real traffic breaks. Neither number is wrong; what is missing is a mechanism joining them.

Phoenix places evaluation, datasets, experiments and tracing side by side to build that connection. Its aim is not merely to surface a problem but to make the analysis around the problem repeatable. The result is a workbench shared by traces and evaluation datasets rather than a dashboard with traces attached.

## Where evaluation sits relative to diagnosis

Most evaluation frameworks follow a fixed shape: a question set, one run, one score. The evaluation Phoenix supports closes a loop instead. A problem exposed in a trace should settle into a dataset; a comparison over that dataset should lead back to the diagnostic view; and a change to prompt, model or retrieval should be tracked as an experiment.

These three requirements define the position of evaluation: downstream of diagnosis and upstream of the next round of it. A standalone offline set yields an isolated number. Feeding failure samples from traces into the set yields a question set that evolves with the system.

## Versioned datasets and their three uses

The README defines datasets precisely: versioned datasets of examples used for experimentation, evaluation, and fine-tuning. The word "versioned" is what separates a dataset from a folder of test inputs.

A dataset first serves as a repository for failure samples. Once a class of production problem is understood, keeping those inputs is far more reliable than reconstructing them from memory. It also serves as the comparison baseline for prompt, model and retrieval changes: two routes scored on the same dataset yield a meaningful difference, while routes scored on freshly written questions yield nothing comparable. Finally, it is the bridge to training and regression, since the same examples can supply fine-tuning data and guard the next release.

All three uses depend on versioning. Adding or removing an example should leave a record; otherwise the question of what the previous score was can never be answered.

## Annotations as a supplement to automated evaluation

Once a system reaches production, automated evaluation is no longer sufficient. Judge models make mistakes, metrics omit dimensions of quality, and the business definition of a good answer rarely fits a rule.

Human labels, review of cases where judges disagree, and explanatory notes on retrieval and answer quality remain necessary. Such notes record why a retrieved passage went unused or why an answer appeared correct while missing the point. None of this can be expressed as a score, yet the next change usually depends on it.

The workbench model supports this directly. An annotation is not a table in a separate system but a layer attached to traces and experiments. Marking a failure while examining it adds the case to the dataset and creates an observation point for later comparison.

## Experiments and the capacity for comparison

The recurring difficulty in many teams is not scoring but comparison: comparing two prompts reliably, stating what a model switch actually improved, and connecting trace diagnosis with offline analysis. All three reduce to one capability. Comparison requires fixed inputs, consistent measurement, and conclusions that trace back to individual examples. Ad-hoc scripts rarely satisfy all three at once, because as scripts multiply, who ran what, on which data version, with which metric, survives only in memory.

An experiment addresses this by fixing the dataset and metric while treating prompt, model and retrieval as variables. Its result reports both the aggregate score and the per-example breakdown, showing which cases improved and which regressed, with each case linked back to its trace. Only at that point does the question of whether a change helped admit a checkable answer.

Experiments also produce a record that teams tend to undervalue: which prompt version, which dataset version, which metric and which conclusion, all in one place. When someone later asks why a model was replaced, the answer lies in the record rather than in a chat thread. The record gains value with team size, since it converts a verbal judgement into something a successor can inherit.

## Key points

- The value of evaluation depends on forming a loop with trace diagnosis.
- A versioned dataset serves as a failure repository, a comparison baseline, and a bridge to training and regression.
- Human annotations supply quality judgements that automated metrics cannot express.
- The experiment format provides comparison traceable to individual examples, together with a record of decisions.
`;export{e as default};