var e=`---
title: Code-first LLM evaluation in DeepEval
date: 2026-09-04
category: ai-basics
summary: This article explains how DeepEval turns quality judgements about LLM applications into test code, and where it sits relative to promptfoo, Langfuse, Phoenix, and MLflow.
tags: [framework, evaluation, observability, deepeval, architecture]
keywords: [code-first eval, LLM evaluation, pytest workflow, test assertions, evaluation framework, observability]
draft: false
---

LLM evaluation usually arrives as a platform: a large set of traces, metric curves, and dashboards that together form an observation surface. When a team needs to judge the quality impact of a change before merging a pull request, the platform often cannot produce an executable conclusion, and reviewers fall back on reading transcripts and forming a subjective impression. The quality judgement was never written as an executable assertion; it stayed at the level of observation and display. DeepEval is positioned to fill that gap.

DeepEval's README describes it as an LLM evaluation framework and states that it is similar to Pytest but specialised for unit testing LLM apps. The weight of that sentence sits on "Pytest-like", not on the number of metrics. The first question it answers is neither how to platformise tracing nor how to build a declarative CI harness, but how to express a quality judgement about an LLM application directly in code. In Python that takes the form of \`assert_test(...)\`; in TypeScript, \`expect(testCase).toPass([...])\`.

## Test code as the unit of evaluation

The shape of those two API calls shows that the subject of evaluation is the test code rather than a product page. A product page answers how data should be displayed; code answers how quality should be expressed. The first requires generating data, opening an interface, and learning to read its charts. The second requires stating, while writing the case, what is being verified and what counts as failure.

This is where many teams stall. The platform and its reports already exist, yet developers still lack a natural way to put an AI quality requirement into their local environment, a pull request, or the test directory. Evaluation then becomes a system owned by a particular role, and it struggles to become a routine action in the development workflow.

## Alignment with existing test culture

Teams that already use pytest, vitest, unit tests, integration tests, and continuous integration tend to ask why LLM evaluation cannot be written, run, and failed like a test. DeepEval's approach is to connect at that layer. It does not need to invent a development habit; it only needs to attach quality verification to the rails the test culture already provides. Fixtures that stage context, CI configuration that decides when to run, and the review habit that inspects newly added assertions all carry over.

The difficulty of the migration lies in expected values rather than in tooling. Conventional assertions compare a deterministic output, while LLM assertions compare a passage of text against a set of criteria and carry inherent ambiguity. Acknowledging that ambiguity and attaching a threshold and a rationale to it is the precondition for treating evaluation as a test; scenarios in which no expected value can be written usually reveal that the requirement itself is not yet clear. Tests survive because writing them and changing code happen in the same motion. Once evaluation lives in another system, behind another interface, and in the hands of another group, it gradually becomes a periodic task.

## Granularity and framework scope

The README lists end-to-end black-box evaluation, complete agent trajectories, individual agent steps, a library of ready-made metrics, synthetic datasets, CI/CD integration, benchmarks, and prompt optimisation. Together these form a code-first evaluation ecosystem: the whole pipeline, the full trajectory, and the individual step each have a mode of expression; datasets can be synthesised; CI can attach directly; benchmarks and prompt optimisation sit on the same layer.

Whether a framework is a metrics collection or an evaluation ecosystem can be judged by whether it offers a mode of expression for each granularity. A framework that offers only scores supports comparing one version with the next; a framework with granularity supports locating the segment where the error occurred. The first pushes the team back to subjective comparison; the second can support subsequent modification.

## Division of labour among adjacent tools

Other routes address evaluation and observability as well, but their first questions differ. Putting those questions side by side locates DeepEval.

| Framework | First question | Relative position of DeepEval |
|---|---|---|
| promptfoo | declarative regression, red-teaming, and CI harness | leans toward code-first test authoring |
| Langfuse | an LLM-native platform | leans toward local, in-code test semantics |
| Phoenix | open traces, diagnosis, and experiments | leans toward test case and metric authoring |
| MLflow | one unified AI engineering platform | leans toward the code-level evaluation layer |

The table exists to force a prior question: is the missing element the observation surface on the platform side or the assertions on the code side? When production problems are invisible and cannot be localised, traces should be built first. No assertion, however complete, covers data that was never collected.

## When the approach fits

The route becomes natural when several signals appear together: developers want to write evaluations the way they write tests; the team already has pytest, vitest, and CI foundations; end-to-end, trajectory-level, and component-level evaluation have to coexist; metrics, datasets, and assertions need to be composed in code; and platform construction is not yet the main task. The reverse also holds: where the current tension is platform-side observability, traces should be completed first. The question that ultimately matters is whether the team lacks a platform observation surface or a language for writing quality requirements as tests.
`;export{e as default};