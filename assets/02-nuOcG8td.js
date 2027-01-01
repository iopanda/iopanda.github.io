var e=`---
title: "Promptfoo's evaluation pipeline: assertions, red teaming, code scanning and CI gates"
date: 2026-09-03
category: ai-basics
summary: What YAML configuration, assertions, matrix comparison, red teaming, code scanning and CI/CD each contribute in Promptfoo, and the order in which they pay off.
tags: [ai-tooling, promptfoo]
keywords: [Promptfoo, assertions, red teaming, code scanning, release gate]
draft: false
---

Running an evaluation once and proving in a review that a change introduced no regression are different objectives. The first needs a script; the second needs a mechanism that repeats reliably and renders a verdict. Promptfoo's capabilities are organised around the second. YAML configuration runs prompts against a set of test cases, assertions check whether outputs meet requirements, providers supply models, reports and CI/CD turn results into a gate, and the red team quickstart adds security scanning to the same toolchain.

## Configuration as test cases

The configuration documentation states that a YAML config runs each prompt against example inputs, the test cases, and validates outputs against requirements, the assertions. The core abstractions are therefore not traces but prompt and provider, test case, assertion and the result matrix. Evaluation moves from an ad hoc script to a declarative config that can enter Git, be reviewed, diffed and handed over.

## Assertions make quality standards explicit

An assertion turns a quality standard into a condition. Whether the output contains valid JSON, satisfies a rubric, meets a metric or passes a custom check can all be expressed as assertions. For collaboration, the shift turns personal experience into executable rules, and review disagreements move from style preference to whether a requirement should exist. Once written, a condition is checked on every run without relying on memory.

Writing the standard down has a second effect: discussion gains a target. One reviewer finds the tone blunt, another finds the content thin, and agreement is unlikely; if the rubric already requires a next action, the outcome is pass or fail rather than a vote. An assertion does not define what good means; it requires that the standard be stated first, which is usually the hard part.

Measured per test case, the success rate of a run is the ratio of cases that pass every assertion to cases scored:

$$
R_{\\text{pass}}=\\frac{N_{\\text{pass}}}{N_{\\text{total}}}
$$

Here $N_{\\text{pass}}$ counts cases whose assertions all pass and $N_{\\text{total}}$ counts scored cases. When the ratio serves as a gate threshold, specific failing assertions should be inspected as well, so that an aggregate number does not hide a local regression.

## Comparison and red teaming

The README and the intro documentation emphasise side-by-side model comparison and the matrix view, which suits three questions: which of GPT, Claude or Gemini is more stable on the same prompt; which prompt version serves a given model better; and whether switching providers breaks a key metric. Matrix comparison turns model selection and prompt tuning into decisions with evidence.

Red teaming is the other main line. The red team quickstart describes Promptfoo as a tool for red teaming generative AI applications that automatically scans 50-plus vulnerability types and can test any endpoint reachable from the local machine or the network. Common categories include jailbreaks and prompt injection, PII exposure, excessive agency and other compliance and security risks. Security sits alongside evaluation rather than as an appendix, which explains a common path: a team adopts the tool to write evals and keeps it for the red team reports.

Attacking from a local machine matters in practice. Many teams will not expose an internal endpoint to an external scanning service, and a scanner that can reach local or intranet addresses is often what makes a security review pass. A red team report earns its place by locating findings: which class of attack succeeded and where it landed, rather than a general risk statement.

## Code scanning and CI gates

The code scanning documentation says the feature uses AI agents to find LLM-related vulnerabilities in code, posts review comments on pull requests automatically, and can publish results to GitHub Code Scanning or the repository Security tab. Risk surfaces before the merge rather than after deployment.

The CI/CD documentation is more direct: Promptfoo evaluates prompts, tests for security holes and acts as a gate before deployment, with support for pipelines such as GitHub Actions and GitLab CI. The difference from some evaluation platforms is the position of the gate rather than the size of the workbench: it is good at blocking questionable changes inside a real engineering system.

Nor is it an island. The Langfuse integration lets a config reference prompts managed in Langfuse through \`langfuse://\`. The design draws a clear boundary: Promptfoo handles test execution and the gate, while prompt assets may live upstream in another system. Admitting that some work belongs elsewhere is usually a sign of a mature product boundary.

## Adoption order and collaboration boundary

The usual order is to build a minimal regression set with evals and assertions, wire it into CI, add red teaming, then add code scanning and team collaboration. The order follows time to payoff rather than doctrine: a regression set can block a bad change the same day, while a red team report needs a clear target to mean anything. Starting with everything at once usually costs weeks of configuration before a single blocked change appears, and enthusiasm tends to fade.

| Capability | The question it answers |
|---|---|
| YAML configuration | How tests are managed declaratively |
| Assertions | What counts as passing |
| Evals | Which prompt, model or provider wins |
| Red teaming | Which security holes the application has |
| Code scanning | Whether a code change introduces AI risk |
| CI/CD | How the gate reaches the release process |
| Langfuse integration | How it coordinates with the asset layer |

Promptfoo does not centre on tracing, yet it is often the first AI quality tool a team actually lands. It directly addresses release gates and regression testing, the two places where value is felt fastest, and it enters existing CI/CD and code workflows with less resistance than a full observability platform. Used only as a local script for trying models, it would merely relocate the cost of manual testing without establishing sustained quality control.

## Key points

- YAML configuration, cases and assertions form the basic abstractions, and the result matrix supports comparison.
- Assertions turn quality standards into executable conditions, and an aggregate pass rate should be read with the failing cases.
- Red teaming scans 50-plus vulnerability types and can test reachable endpoints from the local machine.
- Code scanning exposes LLM-related code risk before merge, and CI/CD turns the set of capabilities into a gate.
- A workable adoption order runs from regression set to CI, red teaming, code scanning and collaboration.
`;export{e as default};