var e=`---
title: One pipeline for quality and security: regression, red teaming and CI/CD
date: 2026-09-04
category: ai-basics
summary: How promptfoo places regression testing, red teaming, security scanning and CI/CD on one automated line, turning quality and safety checks into re-runnable merge gates.
tags: [framework, evaluation, observability, promptfoo, redteam, ci]
keywords: [red teaming, regression testing, security scanning, CI/CD, release gate, promptfoo]
draft: false
---

Pre-release quality and safety judgements are usually assembled from several independent manual steps: functionality is confirmed by clicking through the application, security passes through a questionnaire and a dedicated review, and model changes are relayed by the person responsible for deployment. Each step has an owner, yet its conclusion tends to hold only for that release, and the next release requires collecting it again. promptfoo places regression testing, red teaming, security scanning and continuous integration/continuous delivery (CI/CD) on one engineering line, so quality and safety judgements become automated steps that can be executed repeatedly.

## The subjects of regression testing

Regression is often understood as whether accuracy has fallen, which is too coarse. promptfoo defines more specific subjects: whether a prompt change causes degradation, whether a model replacement causes degradation, whether a provider replacement causes degradation, whether assertions produce new failures, and whether security and compliance indicators regress. The first four are quality dimensions; the last is a security dimension.

Placing them together shows that this regression semantics is closer to a release gate than to a benchmark. A benchmark cares about relative rank on a leaderboard and can be reported quarterly; a gate cares whether this change may ship and must answer before merge. The two differ in time horizon and in the granularity of evidence they require.

Actionability after failure is another difference. A falling score indicates that investigation is needed but not where to look; an assertion failure points directly to a case, an input and an output. The value of a regression report is not its summary number but the grain at which failures can be acted on.

The provider dimension is the most easily overlooked. The model is unchanged and the prompt is unchanged, yet moving the call from one cloud endpoint to another can change output style. Such drift appears in no model-upgrade release note; it can only be observed on a fixed test suite.

## Red teaming and dynamic attack probes

The promptfoo red team quickstart lists four capabilities: automatically scan 50+ vulnerability types, generate dynamic attack probes, target APIs, browsers, models or custom systems, and integrate with CI/CD.

"Dynamic" is the most easily underestimated attribute. A fixed set of jailbreak prompts goes stale within months; after vendors patch, the attack surface moves. Generating probes against the live target is what keeps pace with model updates. CI/CD integration determines whether security scanning is a periodic exercise or runs on every merge.

Coverage requires careful reading. Scanning 50+ types is suitable for an initial sweep that checks for obvious gaps, but coverage is not depth. Defects that are hard to find usually sit in a specific business context and require attack paths designed for that system. The tool offers a starting point, not a finish line.

What changes when security enters the test flow is that security judgements acquire the same failure semantics as functional tests. A security report delivered as a document is read by management and lands as a scheduled item; a check that turns red in the pipeline is read by the person who submitted the change and lands as a fix followed by resubmission. Only the latter has blocking power.

## Self-evaluation of the attack generator

The red team provider documentation does not describe a static set of prompts but an attack-generation runtime: iterative attackers, tree-search attackers, image-based adversarial testing, and an unblocking mechanism that handles targets raising clarifying questions, which would otherwise stall a multi-turn attack.

More significant is policy evals. The mechanism uses promptfoo to evaluate \`PolicyPlugin\`, the test generator itself, bringing the logic that produces attack cases into a real evaluation flow instead of assuming it works.

This step has clear engineering significance. The typical failure mode of a red team tool is not missing a vulnerability class but generating probes that never reach the target: the model politely refuses while the report records a passed check. An unevaluated attack generator provides false reassurance. Measuring the generator with the same evaluation flow closes the loop: the target must be shown to withstand attack, and the attack must be shown to have arrived.

## Failure semantics and thresholds for gates

A quality-and-security gate card should cover five items: functional assertions for behavioural correctness, provider regression for model-replacement risk, red team plugins for the adversarial surface, security scanning for compliance, and a CI failure threshold that defines what degree of failure blocks a merge.

The threshold is the item most often missing. Teams are willing to run tests but reluctant to set a threshold, because a threshold means refusal and refusal requires someone to explain. A test without a threshold has no binding force: it takes effect only when someone chooses to read the report.

Selection therefore reduces to one question: is the pre-release check a manual process or a formal test flow? A manual process depends on someone remembering; a formal flow does not depend on individual memory. The former is workable for a small team and becomes a necessity once releases run in parallel. Between the two sits a change of phrasing: from "I completed the checks" to "the pipeline completed the checks". The first depends on the speaker, the second on the chain itself.

## Key points

- Regression subjects are specific change dimensions, including security and compliance regressions, not a single score.
- Dynamic attack probes and CI/CD integration determine whether red teaming keeps pace with model updates and remains effective.
- The attack generator itself must be evaluated; otherwise successful target defence cannot be distinguished from probes that failed to arrive.
- A threshold is a precondition for a gate; a test without one cannot block anything.
`;export{e as default};