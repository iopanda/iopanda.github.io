var e=`---
title: Where evaluation lives: DeepEval, Promptfoo, Phoenix and Langfuse
date: 2026-09-03
category: ai-basics
summary: A comparison of four LLM evaluation tools by the context they embed evaluation in: code tests, configuration gates, trace diagnostics and a shared workbench.
tags: [ai-tooling, deepeval]
keywords: [DeepEval, Promptfoo, Phoenix, Langfuse, evaluation tooling]
draft: false
---

DeepEval, Promptfoo, Phoenix and Langfuse all offer LLM evaluation, and their feature lists overlap heavily. Comparing them only on whether evaluation is supported flattens the differences that matter. A more useful coordinate is the working context in which evaluation is embedded: a Python test file, a YAML configuration and CI pipeline, a trace-based diagnostic interface, or a workbench shared by several roles. The same claim of support lands in four different engineering positions.

## Four homes and their core questions

| Dimension | DeepEval | Promptfoo | Phoenix | Langfuse |
|---|---|---|---|---|
| Primary role | in-code evaluation and pytest | configuration-driven evaluation, red teaming and CI | tracing and diagnostics | unified AI engineering workbench |
| Core question | how to express a quality standard as tests | how to attach testing and safety gates to the pipeline | how to locate the failing stage in a complex chain | how to connect traces, prompts, datasets and evals |
| Likely team | Python engineering teams | teams oriented to CI/CD and safety gates | teams oriented to troubleshooting | multi-role and platform teams |
| Main limitation | weaker platform collaboration | not tracing-first | not the most direct test gate | heavy for pure in-code evaluation |

The table establishes a first split. More precise boundaries emerge from four pairwise comparisons.

## Code tests versus configuration gates

DeepEval and Promptfoo are often grouped together because both move evaluation out of the notebook into a repeatable process. The difference is where they put it. DeepEval imports a metric, constructs an \`LLMTestCase\`, calls \`assert_test\`, and lets pytest decide pass or fail. Promptfoo fills a YAML file with prompts, providers and asserts, runs it from the command line, and keeps red-team configuration in the same file structure.

If the release process already includes pytest, CI and coverage gates, DeepEval adds little friction: one directory and a set of test files, while the runner, reporting and failure localisation reuse existing infrastructure. When security and platform teams own the gate jointly, configuration-driven Promptfoo is more direct, since one YAML file holds both evaluation assertions and red-team cases. A tests-oriented culture prefers the first; a pipeline-oriented culture the second. The difference is habit, not capability.

The pass/fail semantics of a pytest-based check can be written as a threshold comparison:

$$
\\mathrm{pass} = \\mathbf{1}\\!\\left[\\frac{1}{N}\\sum_{i=1}^{N} s_i \\ge \\tau\\right]
$$

Here $N$ is the number of samples, $s_i \\in [0,1]$ is the metric value of sample $i$, $\\tau$ is the threshold, and the indicator function is 1 when the condition holds. Because pytest determines the outcome, aggregation policy and threshold remain in code, where they can be versioned, reviewed and debugged. Promptfoo expresses the equivalent as a YAML assertion, easier to read but harder to debug.

Migration cost follows the same line. Moving from a notebook to pytest asks an engineering team to accept that evaluation files are code. Moving from ad hoc scripts to YAML asks every participant to learn the configuration structure. The second is friendlier to non-engineering roles and less natural for engineers who debug with breakpoints.

## An evaluation framework and a diagnostic platform

Phoenix leads with visibility. It spreads a complex call out: how many models the request passed through, what each prompt contained, whether retrieved documents were relevant, and which stage absorbed the latency. Phoenix is built on OpenTelemetry, and OpenInference is a set of tracing conventions layered on OTel for LLM applications, so instrumentation does not have to be rewritten per framework. Evaluation in Phoenix is one exit from the diagnostic chain: locate the suspicious stage, then determine whether it actually failed.

DeepEval runs in the opposite direction. It starts from the score an output should receive, treats pass/fail as the endpoint, and uses traceability to explain failures. DeepEval can store traces and present views of them, but that interface is rarely the reason for selection. The two tools therefore form a sequence more often than a choice: use Phoenix to locate the failure, then use DeepEval to encode that failure as a test that turns red.

## Workbench and engine

Langfuse aims to serve as a workbench: prompts are managed as versions, datasets accumulate, a playground is available for experiments, traces are inspected, evals run, and members collaborate in the same workspace. That structure is heavy for a small team and appropriate for an organization where multiple roles share a quality standard.

DeepEval aims much narrower: write evaluation in code, run it in CI, attach metrics to the framework. It does not try to be the interface a team opens daily. If the urgent gap is getting engineers to actually run evals, DeepEval has lower friction. If it is aligning product, data, engineering and annotation roles on one quality standard in one place, Langfuse is more complete. One covers zero to one; the other one to coordination.

## Applicability and selection conclusion

DeepEval's advantage is not feature count. It is pytest habit: an assertion is a test, and the runner and reports need no relearning. It is metric coverage, from G-Eval-style semantic judging to trajectory and component-level evaluation for agents. It is framework integrations close to engineering practice, where mainstream stacks usually attach without rewriting business code. And it is a two-step path — establish evaluation with the open-source framework, then add the commercial platform if required.

Several teams should not start with DeepEval. If the primary pain is observability and troubleshooting, it will not explain where latency goes. If a shared workbench is required, the feature is absent. If the process is a configuration-driven gate, Promptfoo fits better. If the team lacks a Python testing culture, dropping evaluation into pytest will not create a habit that never existed.

The dividing line is where quality judgement lives day to day: in an engineer's test files, in pipeline configuration, in a trace panel, or in a shared workbench. When the context does not match, even a complete feature list is unlikely to be used consistently.
`;export{e as default};