var e=`---
title: Promptfoo prompt testing: assertions, version labels, and release gates
date: 2026-09-03
category: ai-basics
summary: Promptfoo treats prompts as repeatable test inputs, judges outputs with assertions, and binds verification results to specific versions through labels and CI gates.
tags: [ai-tooling, prompt-management, promptfoo]
keywords: [prompt testing, assertions, prompt versioning, result matrix, release gate]
draft: false
---

Production prompt failures are rarely total. They appear as a missing JSON field, a date format the downstream parser rejects, or a request that should have been refused and is handled as a normal case. Human review catches some of these defects, but it produces judgments that are difficult to transfer or reproduce. Promptfoo treats a prompt as a repeatable test input: it combines prompts with test cases and providers into a result matrix, evaluates outputs with assertions, and uses version labels to attach each verdict to a specific release. This section describes the responsibilities, dependencies, and limits of prompts, assertions, labels, and CI/CD.

## Prompts as test inputs

A Promptfoo configuration has three main parts: \`prompts\`, \`tests\`, and \`providers\`. Each prompt runs against a set of test cases on every configured model, and the run produces a matrix. One axis holds prompt versions and the other holds models; each cell records how one combination performed on the test set. A debate about which phrasing is better becomes a comparison of specific rows and columns.

The value of this arrangement is variable isolation. When one change touches both the prompt and the model, the cause of a difference cannot be recovered afterwards. Once the model is part of the configuration, a model switch becomes an explicit change and the result has a basis for comparison. Behavior of the same prompt often varies more across models than expected, while switching models is cheap, so the provider configuration is a dimension that test design cannot omit.

## Assertions as executable pass conditions

Assertions turn quality judgments into executable rules. Promptfoo supports both deterministic assertions and model-graded assertions. Deterministic checks test whether the output is valid JSON, contains required fields, or satisfies a regular expression or script condition. Model-graded checks use a model and a rubric to evaluate semantic quality. An assertion set is closer to the boundary conditions of a regression suite: it records which defects are unacceptable, and it does not attempt to judge overall quality.

That orientation shapes how assertion sets grow. Each production incident involving a format or business rule adds one corresponding check, so the set evolves together with incident samples rather than being derived from a style guide. Model-graded assertions carry variance, which makes them useful as quality signals; format and business rules still belong to deterministic assertions.

## Version labels and the ownership of a verdict

Promptfoo does not manage prompt assets. It references upstream versions through the Langfuse integration: \`langfuse://prompt-name:version\` addresses a specific version, while \`langfuse://prompt-name@production\` and \`langfuse://prompt-name@staging\` address labels. Langfuse Prompts stores versions, labels, and release records; Promptfoo verifies whether a given version passes its tests. The two systems meet at version and label.

Without that alignment, a test report loses its subject. The report can state that a prompt was tested, but it cannot say which version runs in production or which version the passing verdict belongs to. Labels move with releases. If a test record stores only a label and not the resolved version, the conclusion cannot be reproduced later. Binding a test result to the tested version is what keeps a verdict valid over time.

## Side-by-side comparison and side effects

Side-by-side comparison reveals the side effects of a change. The same prompt across models, or the same model across prompt versions, can be inspected in parallel within the matrix. A prompt edit rarely affects a single property. Adding a constraint for one edge case may make another class of requests answer in a harsher tone; adjusting the tone may drop required fields. Comparison makes such changes visible, but its value depends on an existing test matrix and assertion set. Without them, the comparison covers two pieces of plausible text.

## CI/CD gates and security scope

CI/CD integration turns verification from an analysis step into a pre-merge check. Prompt changes run tests before reaching the main branch, and a regression blocks the merge. The gate changes the default: skipping the check now requires a justification. Promptfoo also provides red teaming, which probes whether a prompt can be bypassed or induced to produce disallowed output. Security risk and quality regressions are then checked in the same step instead of being split between teams.

The capabilities divide as follows:

| Capability | Question it answers |
|---|---|
| Prompts and test cases | Which inputs and scenarios are evaluated |
| Assertions | What result counts as passing |
| Labels and versions | Which version a verdict belongs to |
| Matrix compare | Which prompt and model combination performs better |
| CI/CD | How a failing change is stopped before release |
| Red teaming | Whether the prompt introduces security risk |

Adoption usually starts with test cases and assertions for the prompts that matter, continues with CI/CD integration, and ends with alignment to Langfuse labels and production versions. Starting from full-chain alignment tends to make even the first executable assertion hard to write.

## Key points

- Prompt testing requires organizing inputs, models, and test cases into a repeatable result matrix.
- Assertions define the boundary of unacceptable defects; deterministic and model-graded checks serve different roles.
- A test verdict must be tied to a specific version; labels move, version numbers do not.
- CI gates change default behavior and depend on a stable assertion set.
- Red teaming brings security verification into the same release process and widens the risk scope of prompt management.
`;export{e as default};