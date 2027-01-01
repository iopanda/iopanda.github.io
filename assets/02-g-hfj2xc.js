var e=`---
title: Declarative evaluation config: the test contract, provider matrix and assertion model
date: 2026-09-04
category: ai-basics
summary: How a single declarative eval spec organizes prompts, providers, tests and assertions into a shareable, re-runnable test contract suitable for CI gating.
tags: [framework, evaluation, observability, promptfoo, assertions, config]
keywords: [declarative config, eval spec, providers, assertion model, promptfoo]
draft: false
---

Maintainability of an evaluation system depends largely on the form in which evaluation intent is stored. When prompts, model identifiers and judgement logic are scattered across several scripts, the scripts may still run, but the team can no longer tell what a modification changes. promptfoo consolidates prompts, providers, tests, assertions, filters, tags and output formats into one declarative configuration, so an evaluation exists as a specification rather than as a procedural program. The result is three engineering properties: a readable boundary, reviewable intent, and repeatable execution.

## The test contract as the primary language

In promptfoo, the boundary of an evaluation is declared by configuration. The prompts under comparison, the providers being called, the cases being covered and the assertions applied to each case all appear as structured fields; the evaluation plan can be reconstructed without reading an implementation. This organization places evaluation intent in the same position as code with respect to review.

A declarative specification is also a reviewable object. When an assertion threshold, a case set or a provider list changes, the diff is concentrated in the corresponding field, giving reviewers a concrete place to comment. The specification removes hidden state between environments: the same configuration produces the same tests and judgement rules locally, in continuous integration and on another machine.

The distinction is often underestimated. In a script-based evaluation, intent exists primarily in the author's memory: the script runs, but no one dares modify it, because any line might affect invisible global state. A contract states explicitly what is tested, what decides the outcome and what degree of success counts as passing; editing the configuration edits the intent itself.

## The provider matrix as a comparison object

promptfoo treats the provider as a first-class object, which makes comparison a structured operation. One test suite can run against several providers, one prompt can be compared across models, and a regression suite can be reused across versions and deployment targets.

The difference from a hand-written script is the position of comparison logic. In scripts, comparison is scattered across loops and print statements; adding a model adds nesting, and adding a comparison dimension often forces a rewrite. Once comparison is a framework object, the evaluation becomes a matrix: providers occupy one axis, cases the other, and one configuration entry yields a full column of results. What teams need is not a one-off multi-model comparison but the ability to expand comparison dimensions without editing code.

Reuse is the subtler half. Once providers are declared independently, a test suite written for one model keeps working when the model is replaced, upgraded or redeployed. Regression shifts from assembling a new case set to swapping an axis and running again. The test suite becomes an accumulating asset.

## The assertion model and pass/fail semantics

Assertions move model output beyond the vague judgement that it "looks reasonable". Output can be evaluated by rules, scored by a model-graded judge, mapped to pass/fail semantics and used as a condition in a CI gate.

These capabilities build on one another. Deterministic rules handle format, keyword presence and JSON parseability; model-graded judges handle dimensions that cannot be encoded as rules, such as topicality and tone. Pass/fail semantics make failures countable; countability makes thresholds meaningful; thresholds allow a test to block a merge.

Assertions change the basis of quality control. Without them, quality depends on the reviewer's immediate impression and is hard to reproduce. With them, quality becomes a number that can be debated, tuned and owned. Engineering requires exactly this measurability.

## The cost of the declarative route

The benefits of declarative configuration lie in sharing and automation: a specification delivered to a colleague reproduces the conclusion without installing an identical environment or understanding a wrapper layer, and it can enter continuous integration and run over large matrices.

The cost concentrates in flexibility. For highly custom control logic, declarative configuration is less expressive than general-purpose code; some advanced workflows still require an extension or script. A configuration can describe applying several checks to every output, but it cannot express a stateful flow in which the previous answer determines the next question. Embedding such flows in configuration usually produces YAML that is difficult to maintain.

A second cost is discussed less often: declarative syntax lowers the formal barrier to evaluation without lowering the judgement barrier. Filling every field does not make a judgement valid, and an arbitrary threshold of 0.8 does not establish a quality standard. Configuration reduces execution cost, not design cost.

The choice of route therefore depends on the dominant shape of the evaluation. Tasks dominated by matrix comparison suit a declarative specification; tasks dominated by multi-step stateful processes suit code. The two are not mutually exclusive: mature teams usually use configuration for the trunk and scripts for edge cases.

## An evaluation specification checklist

A configuration inventory can precede tool selection. List the prompts, providers, tests, assertions, filters and outputs the system requires, and annotate the source of each; the missing items are often exactly the ones long covered by manual work. The same list supports a judgement: if the evaluation is still assembled from scripts, the problem is not tool capability but the absence of a re-runnable, comparable contract.

## Key points

- Declarative configuration fixes evaluation intent as a test contract, making its boundary, judgement and pass condition reviewable and repeatable.
- Treating providers as first-class objects turns cross-model and cross-version comparison into matrix operations, so test suites become reusable.
- Assertions convert output judgement into pass/fail counts, which is a precondition for evaluation to enter a CI gate.
- The declarative route lowers execution cost rather than judgement cost; complex stateful flows remain the responsibility of code.
`;export{e as default};