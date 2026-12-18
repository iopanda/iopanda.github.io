var e=`---
title: Promptfoo's organisational adoption signals: acquisition, disclosure, and evidence strength
date: 2026-09-03
category: ai-basics
summary: Promptfoo's public named cases are limited; the available evidence consists of an acquisition announcement, project documentation, and self-reported scale figures.
tags: [ai-tooling, prompt-management, promptfoo]
keywords: [organisational adoption, acquisition integration, adoption scale, enterprise profiles, release gate]
draft: false
---

On the question of who uses Promptfoo, the publicly checkable answer is short: in March 2026 OpenAI announced that it had agreed to acquire Promptfoo, the project documentation states that the work continues as open source, and the website displays a set of unnamed enterprise profiles. How those organisations use the tool is not disclosed. This section gathers the verifiable adoption signals and marks the strength and limits of each type of evidence.

## Types of evidence and their boundaries

Two kinds of evidence are available, with different strength. The first names specific organisations, such as the acquisition announcement and project documentation. The second consists of adoption scale and industry profiles disclosed by Promptfoo itself: broad coverage without organisation names.

Neither amounts to a customer case study. For organisations that have not published implementation details, describing their architecture, return on investment, or internal process would be unfounded inference; the industry profiles on the website serve as adoption signals only. Once this boundary is fixed, the remaining judgments become defensible.

## The OpenAI acquisition

Promptfoo's company update states that it has agreed to be acquired by OpenAI, that the project will remain open source, and that the team will continue serving users and customers. The announcement adds that OpenAI plans to integrate Promptfoo's core technology into the model and infrastructure layers so that vulnerabilities can be caught early. It defines the problem Promptfoo addresses as AI security, evaluation, and compliance, including early identification of behavioural risk in large enterprises.

The adoption method is acquisition rather than integration. The cost is that an external tool's capability is absorbed into a larger platform; the benefit is that prompt testing and security gating move forward into the model and infrastructure layers. The announcement also notes that closing is subject to customary conditions. The publicly confirmable conclusion is an organisational verdict: OpenAI chose to acquire the company and committed to continuing the open-source route.

## Project documentation and the Anthropic claim

Earlier drafts stated that the README listed Anthropic as a user. A check of the repository README on the main branch and in several historical versions found no such statement. The current README opens with "Promptfoo is now part of OpenAI. Promptfoo remains open source and MIT licensed." and does not list Anthropic. The claim is therefore not used as evidence, and whether Anthropic uses Promptfoo internally cannot be confirmed from public material.

## Adoption scale and industry profiles

The acquisition announcement provides three figures: more than 350,000 developers have used the tool, 130,000 are active each month, and teams at more than 25% of Fortune 500 companies rely on it. The figures are company-reported and not independently audited, but they indicate that the tool has entered organisation-level development processes, especially among teams that test prompts, run red teaming, and connect AI quality to enterprise release chains.

The website homepage presents another set of signals: Top 5 global retailer, Top 3 U.S. wireless carrier, Top 3 global strategy consultancy, Public legal & tax provider, Top 5 U.S. healthcare company, Top foundation model lab, Top 3 U.K. insurance provider, Global ERP leader, Top 3 travel site.

The common features of these industries are clear: prompt changes carry high risk, compliance and security requirements are strict, verification must move ahead of release, and manual spot-checking cannot hold up. Profiles are weaker evidence than named cases, yet they indicate a target market of regulated, governance-heavy enterprises rather than individual developers.

## Adoption through collaboration with the Langfuse asset layer

Another often overlooked adoption pattern comes from the Langfuse integration documentation: Promptfoo can reference prompts managed by version or label in Langfuse, for example \`langfuse://prompt@production\`.

The mechanism addresses a specific confusion: prompt assets and test results are kept in separate places, the version running in production is unclear, and release labels do not match verification results. In this pattern Promptfoo acts as the downstream verification layer rather than the asset centre. The cost is coordination between two systems; the benefit is a clean split between prompt management and the test gate.

| Organisation / signal | Role in prompt management |
|---|---|
| OpenAI | core layer of prompt verification and security capability |
| Project documentation | continuation of the open-source route under MIT, with no specific users listed |
| 350k developers / 25%+ of Fortune 500 | adoption-scale signal, company-reported |
| Unnamed enterprise profiles on the website | prompt test gate in high-liability industries |
| Langfuse label/version integration | interface between the asset layer and the verification layer |

The scarcity of named cases has the same explanation. Testing and security workflows are sensitive by nature, and most enterprises do not publish internal details. For this type of tool, being used in release gates across many organisations fits its character better than a larger set of customer stories: it handles prompt regression, vulnerability scanning, and release blocking, which belong to internal engineering processes rather than marketing material.
`;export{e as default};