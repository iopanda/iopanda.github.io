var e=`---
title: DeepEval's pytest-style workflow, CI integration, and regression testing
date: 2026-09-04
category: ai-basics
summary: DeepEval connects assertions, a test runner, and dataset iteration to existing test and CI workflows so that prompt and model changes can be validated as regressions.
tags: [framework, evaluation, observability, deepeval, pytest, ci]
keywords: [pytest-style workflow, evaluation assertions, regression testing, CI integration, LLM evaluation]
draft: false
---

After a prompt or model change, the same difficult cases must still pass. Rereading conversation logs case by case is expensive enough that validation is often deferred, and regressions reach production before they are detected. DeepEval places a test runner, assertion matchers, dataset iteration, and CI integration in a single developer workflow, allowing evaluations to be written, executed, and regressed like ordinary tests. This section addresses the code-first workflow, its two language entry points, the regression mechanism, and its boundary with declarative configuration.

## Integration with existing test workflows

DeepEval explicitly positions itself against Pytest and Vitest, combining a test runner, matchers, dataset iteration, and CI integration in one developer workflow. The value lies not in syntactic resemblance but in three properties: developers do not need to adopt an unfamiliar execution model; evaluations can sit beside existing tests, fixtures, CI, and code review; failures can be explained and repaired like ordinary test failures.

These properties determine whether evaluation enters daily development. The barrier to a tool comes from placement as much as from learning cost. A method that requires a separate process, a separate interface, and a separate maintenance group tends to become a directory that nobody opens. The quality of failure messages matters as well. An assertion that reports only failure differs substantially in repair cost from one that reports a missing citation and an answer that exceeds the syllabus.

## Two language entry points and shared semantics

DeepEval provides two code-first entry points: \`assert_test(...)\` in Python and \`expect(testCase).toPass([...])\` in TypeScript / Vitest. Together with the batch command \`deepeval test run\`, these interfaces indicate that the intended product is a testing language rather than a web panel for displaying results. Matchers perform the translation. A metric emits a score and a reason; \`toPass([...])\` converts them into a readable assertion that identifies the blocking metric, the size of the gap, and the cause. A readable assertion is a repairable assertion.

A panel starts from results and displays them. A language starts from a written requirement and executes it. The second approach has a higher initial cost, but its output can be committed to a repository, reviewed, and maintained by subsequent owners. Shared semantics across the two entry points matters more than uniform syntax: the same metric expresses the same requirement in Python and TypeScript, which prevents one team operating in two languages from developing two standards.

## Regression as repeated execution

The regression mechanism is direct. Once test cases, datasets, metrics, and thresholds are in place, every change to a prompt, model, or agent logic can rerun the same cases and report pass or fail with reasons. Change becomes a test result instead of a subjective comparison. Subjective comparison incurs two costs: human time and memory of the previous result. Both are unreliable, and that unreliability propagates into every decision.

Rerunning also imposes a discipline: the cases that must always pass have to be written down. A requirement that cannot be written has not yet become executable. The cost structure of change shifts accordingly. A prompt that previously could not be adjusted for lack of feedback can now be modified and validated; the obstacle was not the modification itself but the absence of feedback.

## Division of labor with declarative configuration

Both approaches integrate with CI, but they work differently. promptfoo favors declarative configuration, a command line, and matrix testing. DeepEval favors in-code authoring, metric objects, and the test-runner model. A practical boundary: when a case is a grid of inputs against a set of configurations, declarative configuration is more concise and a new dimension costs one line; when a case must read intermediate state, construct multi-turn context, or assert each agent step, code is more natural because a grid cannot express the order "check this first, then that".

DeepEval therefore suits teams that treat evaluation as part of the code. This is a question of fit rather than capability. When a few fixed inputs suffice, writing code adds maintenance work without a corresponding benefit.

## CI scope and threshold strategy

Not every evaluation belongs in CI. Each run consumes time and tokens, and CI has limited patience; a pipeline that takes forty minutes will eventually be bypassed. Select the paths that every change touches: prompt templates, retrieval configuration, tool descriptions, model versions. Leave the rest to local or scheduled runs; detection rates do not degrade materially.

A two-tier split is usually better than a single policy: run only the subset related to the change on pull requests, and reserve the full set for nightly runs or pre-release. Interception capability is preserved without extending the pipeline beyond what developers will wait for. Thresholds do not need to be precise initially. Set a value that catches obvious regressions, then tighten it after several dozen real results. Pursuing precision at the start usually stalls the evaluation in its first week.

The final artifact should record whether the project uses pytest or vitest, which evaluations belong in CI, which metrics carry thresholds, and whether the regression needs fit a code-first or config-first approach.

## Takeaways

- The value of a pytest-style workflow is placing evaluation inside existing test, CI, and review processes.
- \`assert_test(...)\` and \`toPass([...])\` express quality requirements as executable assertions.
- Regression relies on rerunning the same cases and writing down which cases must always pass.
- CI should cover high-frequency change paths, with PR subsets and full runs in separate tiers.
`;export{e as default};