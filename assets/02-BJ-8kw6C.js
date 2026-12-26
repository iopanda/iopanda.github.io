var e=`---
title: Metrics, test cases, and dataset-driven evaluation in DeepEval
date: 2026-09-04
category: ai-basics
summary: DeepEval treats each metric as a test assertion with a threshold and failure semantics, and uses datasets and trajectory evaluation to turn scattered samples into repeatable test sets.
tags: [framework, evaluation, observability, deepeval, metrics, dataset]
keywords: [LLM evaluation metrics, test assertions, dataset-driven evaluation, trajectory evaluation, synthetic datasets]
draft: false
---

In DeepEval, a metric does more than assign a score to a response. Each metric combines an explicit evaluation standard, a threshold, a score with a stated reason, and a pass or fail verdict for a test case. Datasets and trajectory evaluation extend this unit from a single example to a repeatable suite of tests. The resulting design lets quality requirements be written as executable assertions instead of being recorded as observations. This section covers metric semantics, metric families, dataset organization, and trajectory evaluation; cost and platform boundaries are treated separately.

## Metrics as test assertions

A DeepEval metric normally carries four elements: an explicit standard, a threshold, a score with an explanation, and a verdict that determines pass or fail. Without a threshold and a reason, the output remains an observation. With both in place, the metric becomes a testing primitive that can be asserted, aggregated, and executed repeatedly.

The threshold requires a prior commitment: the score at which a case passes. That commitment converts evaluation from discussion into execution. Without a threshold, every movement in the score requires an interpretation; with one, the movement appears directly as a test failure. The reason serves a complementary role. A failure reported only as a number must be diagnosed by inference, while a failure with an explanation usually points to a specific sentence in the prompt or a specific passage in the retrieved context. A metric missing any of the four elements cannot perform the role of an assertion: without a standard the target is undefined, without a threshold interception is undefined, and without a reason the repair path is undefined.

## Metric families by system shape

DeepEval organizes metrics into families that correspond to system shapes: custom and all-purpose, agentic, RAG, multi-turn, MCP, multimodal, and categories such as safety, correctness, and deterministic. The division follows the object of evaluation. RAG requires separate assessment of retrieved evidence and of generation grounded in that evidence. Multi-turn evaluation examines reference, revision, and forgetting across a conversation. Agentic evaluation examines which tools were called and in what order. Multimodal evaluation checks whether image and text agree. These families are not divisions of one universal scale; each addresses a distinct system shape.

The deterministic family differs in kind. It derives its verdict from logic that can recompute an outcome rather than from another model's judgment. Whenever the correct answer can be written down explicitly, a deterministic metric should run first; only material that cannot be formalized should be delegated to a model grader. Reversing that order increases cost and reduces stability at the same time. The custom and all-purpose families indicate a further requirement: production systems contain standards that no built-in metric covers, such as requiring an answer to cite a specific chapter of a course syllabus. A framework must allow such standards to be composed and asserted on the same terms as built-in metrics.

## Datasets as iterable test streams

DeepEval provides synthetic datasets, benchmark datasets, \`evals_iterator()\`, and multi-turn goldens. These mechanisms support one transition: the unit of evaluation moves from a single test case to a batch. Synthetic data addresses coverage, since edge cases absent from production logs can be constructed. Benchmark datasets address reference, since an internal score becomes interpretable only against an external coordinate. The two are not substitutes; one fills gaps, the other aligns results.

The difference becomes visible during regression. A single case yields one observation, and a prompt change requires another look. A structured collection yields a test set that can be re-executed in full. The name \`evals_iterator()\` states the intended model: a dataset is an iterable stream of tests, not a table of samples for spot checks. A stream is designed to be run repeatedly, and its structure, version, and failure history can be kept under version control.

## Trajectory and step-level evaluation

DeepEval supports end-to-end evaluation of LLM applications, evaluation of complete agent trajectories, and evaluation of individual agent steps. This support acknowledges that final text alone is insufficient for complex systems. An answer can be correct while the path is defective: an unnecessary retrieval, a loop through tools, a discarded intermediate result. An answer can also be imperfect while the path is sound. Final-text scoring cannot distinguish these cases, and the appropriate repairs differ.

The three granularities form a layered diagnostic: end-to-end evaluation judges the result, trajectory evaluation judges the process, and step evaluation judges a component. When a failure occurs, diagnosis can proceed from confirming the failed result, to locating the offending step in the trajectory, to examining that step's input and output. Without the trajectory layer, the failure location remains unknown.

## Organizing evaluation assets

Listing the five metrics a system needs most, the test cases that carry them, and the source of the data exposes gaps in the evaluation setup. Such a list usually shows that the decisive difference has little to do with metric selection and depends on whether evaluation remains a collection of scattered samples. Scattered samples answer a single observation; dataset-driven testing answers whether a change is safe. The first produces records, the second produces regression capability, and only the latter gives quality requirements engineering force.

## Takeaways

- A metric is an assertion formed by a standard, a threshold, a reason, and a verdict.
- Deterministic metrics should absorb formalizable judgments; model graders handle the remainder.
- Datasets raise the unit of evaluation from one case to a repeatable test stream.
- End-to-end, trajectory, and step evaluation together enable failure localization.
`;export{e as default};