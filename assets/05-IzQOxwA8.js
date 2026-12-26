var e=`---
title: Executable quality assertions for a course assistant agent
date: 2026-09-04
category: ai-basics
summary: Course assistant agents tend to fail with fluent incorrect answers, and DeepEval turns their quality requirements into executable assertions and a layered evaluation structure.
tags: [framework, evaluation, observability, deepeval]
keywords: [DeepEval, course assistant agent, executable assertions, answer relevancy, trajectory evaluation]
draft: false
---

Course assistant agents seldom fail with a traceback. A student asks when an assignment is due and gets the correct date. A follow-up asks about the late-submission penalty and the answer mixes in the policy of a different course. A request to explain a concept and cite a source returns a citation that is well-formed, confidently worded, and nonexistent. All three answers read smoothly; two are usable. No alert fires and the logs look unremarkable, so the failure surfaces only in an evaluation.

That raises the question of where the judgment about a good answer is stored. A rule that exists only in a requirements document and a nod at review time does not constrain a release. DeepEval's proper role in such a system is not a productized observability platform; it converts quality requirements into metrics, test cases, datasets and thresholds that live in code. The central object is the executable quality assertion.

## Quality requirements as metrics

The quality requirements of a course assistant reduce to a short set of decidable properties, each mapped to a computable metric. Correctness checks that the answer agrees with the course facts. Faithfulness checks that its claims come from the course material rather than from the model's own generation. Answer relevancy checks that the response addresses what the student asked. Role adherence checks that the assistant stays inside its role, without promising grades or making decisions reserved for the instructor. Tool correctness checks that the assistant selects the right tools and passes real arguments.

A requirement that stays in a document can win unanimous agreement in review and still go unverified in production. Once it is written as test code, "unacceptable" becomes a failure record in each test run, with a reproducible sample attached. The difference is whether an automated check can stop a change from reaching the main branch.

## A five-layer evaluation structure

A structure that remains maintainable is usually organized in five layers, each with one responsibility:

- Test case layer: course question answering, policy question answering, citation question answering, and multi-turn dialogue samples.
- Metric layer: correctness, faithfulness, answer relevancy, role adherence, tool correctness.
- Dataset layer: goldens, synthetic datasets and regression cases.
- Runner layer: pytest, \`deepeval test run\`, vitest.
- CI layer: thresholds on key metrics enforced as a pull-request gate.

Layer separation allows each layer to change independently. Thin coverage calls for more samples; inaccurate grading calls for a different metric; moving from local pytest to \`deepeval test run\` in CI requires no rewrite of the cases; thresholds can tighten or loosen with the release stage. When all five concerns mix in one script, any edit risks breaking an unrelated responsibility.

The sample connects the layers. A course question first exists as a golden that points at a correct answer, then enters a dataset as a regression case, receives a score from a metric, and ends as a gate condition in CI. Turning a manually saved dialogue fragment into a pipeline gate means passing through exactly these layers.

## Gate scope and cost

The CI layer should not gate every metric. What deserves to block a merge is the short list whose failure implies a rollback: a citation to nonexistent material, an answer to a different question, a breach of the role boundary. The remaining metrics belong in the report as trends. When too many checks are gated, the usual response is to route around the check rather than fix the defect, and the gate loses its constraint.

The choice of gate metrics also determines evaluation cost. Running every metric over every sample on every pull request adds model-call spend and latency. A stable practice is to let fast, low-cost metrics serve as merge gates and schedule the expensive full evaluation for nightly or pre-release runs, with both results written to the same report.

## Difference from declarative test tools

This choice does not imply that promptfoo is weak. promptfoo is reliable for declarative configuration, command-line use, and CI: cases are declared in a configuration file, executed in batch, and inspected afterwards.

The course assistant's requirements pull the other way. Developers need to author metrics and test cases directly, without translating requirements into a configuration file first. Evaluation needs to fit an existing pytest or vitest workflow instead of introducing a second runner. Evaluation also needs to span three granularities at once — end-to-end, trajectory and component — answering whether the whole conversation succeeds, whether the tool calls on the trajectory are correct, and how retrieval, generation and tool selection perform individually. Those requirements point to an evaluation language inside code, which a declarative test list poorly supports.

## Limits of applicability

DeepEval's scope is limited to whether an assertion passes. If the team's principal gap is a productized observability platform, a shared dashboard, or organization-wide governance, DeepEval does not fill it. It is inexpensive to adopt while platform-level collaboration is not the main tension; once collaboration and observation become primary, the tool should be treated as an evaluation layer, with traces, dashboards and governance assigned to the tools responsible for them.

## Key points

- Failures of a course assistant agent mostly take the form of fluent wrong answers, reliably caught only in evaluation.
- Quality requirements should be implemented as metrics and test cases in code rather than left in requirements documents.
- The evaluation structure has five layers — test case, metric, dataset, runner and CI — each replaceable on its own.
- Merge gates cover only metrics whose failure requires a rollback; the rest inform trends.
- DeepEval answers whether assertions pass; observation, collaboration and governance belong to other tools.
`;export{e as default};