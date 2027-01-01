var e=`---
title: "Langfuse for procurement: licence boundaries, pricing tiers and self-hosting costs"
date: 2026-09-03
category: ai-basics
summary: An assessment of Langfuse maturity, licence boundaries, pricing tiers and the total cost of self-hosting, including what the free tier does not cover.
tags: [ai-tooling, langfuse]
keywords: [open source licensing, total cost of ownership, release cadence, subscription pricing, LLMOps]
draft: false
---

As of early September 2026, the Langfuse GitHub page showed roughly 34.1k stars, 3.7k forks and 885 open issues, with recent updates and pushes within days. The numbers indicate an actively maintained project and a mainstream open source AI engineering platform. A procurement review still has to answer four different questions: whether maintenance continues six months out, whether the free tier carries a team to launch, where the open source licence stops, and what self-hosting actually costs. A wrong answer to any of them can cost more than the tool selection itself.

The four answers do not overlap. Star counts do not guarantee painless upgrades, free does not mean cheap at scale, and open source does not mean the whole repository is free to modify. Compressing all four into "the project is active" removes any checkable basis for the decision.

## Community scale and release cadence

GitHub statistics describe scale; release cadence needs the releases feed. Between 27 August and 3 September 2026, the project published several stable versions in a row, from \`v4.22.0\` through \`v4.28.0\`.

Frequent releases cut both ways. New models, frameworks and protocols are supported quickly instead of waiting for a half-yearly window. At the same time, production deployments need version governance, staged upgrades and regression checks. The burden is heavier with self-hosting, where the upgrade and any compatibility problem belong to the operating team.

## Licence boundaries and enterprise extensions

The README states that the repository is MIT licensed except for the \`ee\` folders, while the GitHub API reports the SPDX identifier as \`NOASSERTION\`. The combination means the project cannot be classified simply as "pure MIT".

For procurement, the task is to map which capabilities sit in the open core, which fall into enterprise extensions, and which require a separate licence. Organisations with strict compliance rules should have legal review the licence early, before discovering at launch that a dependency needs commercial terms. Enterprise capabilities typically cover audit logs, single sign-on, fine-grained access control and support service levels, none of which is guaranteed in the open core.

## Pricing tiers and unit billing

Public pricing lists four cloud tiers. Hobby is free and requires no credit card, which suits personal projects and proofs of concept. Core costs $29 per month, with a longer data access window and unlimited users. Pro costs $199 per month, with three years of data access and higher limits. Enterprise costs $2,499 per month and adds audit logs, SCIM, custom rate limits and a service level agreement. Pro can add the Teams add-on at $300 per month, and Enterprise includes those capabilities by default.

Subscription fees sit on top of usage billed by unit. Each trace, observation, score and facet result counts as one unit. Paid tiers include 100k units, and additional usage is charged at declining rates as volume grows. The ladder supports gradual adoption: a low entry point, same-day trials for small teams, and a visible step from experiment to production.

The free tier answers the starting question only. How the unit count grows, where the bill lands once trace and evaluation volume rises, and how storage is charged as prompts and datasets accumulate all belong in the proof-of-concept discussion. A proof of concept usually involves a few people viewing a few requests. In production, request volume, headcount, historical data access and compliance auditing arrive together. None of these costs appears on the free tier, and together they dominate the invoice.

## The total cost of self-hosting

The README offers two routes, Cloud and self-hosted. Self-hosting supports local Docker Compose, a virtual machine, Kubernetes Helm and cloud templates.

| Route | Main cost |
|---|---|
| Cloud | Subscription + usage + internal integration work |
| Self-hosted | Infrastructure + operations + upgrades + data storage + people |

The difference between the routes is not free versus paid. It is money for convenience versus staff for control. For teams sensitive about privacy, compliance and data sovereignty, self-hosting is close to mandatory, but databases, storage, backups, upgrade windows and on-call duty do not disappear because the software is open source. The open core carries no software fee when self-hosted, while enterprise extensions still require licensing.

Nor is the route a one-time bet. A common path starts on Cloud to get the workflow running, confirms that the team uses traces and evaluation, then reassesses a migration. Support for moving from Cloud to self-hosting lowers the cost of an early decision. Starting self-hosted can instead incur operations costs before anyone has confirmed the value.

## Adoption path and quality assessment

Quality can be assessed on four levels. Product completeness: observability, evaluation, prompt, dataset, playground and API form a system. Ecosystem coverage: integrations for OpenAI, LangChain, LlamaIndex, Haystack, LiteLLM, Dify, Flowise, OpenWebUI, Promptfoo and CrewAI are provided. Documentation maturity: product, integration, pricing and self-hosting documentation are reasonably complete. Organisational risk: a broad surface, a fast release cadence, and an open-core boundary that has to be checked directly.

| Stage | Suggestion |
|---|---|
| Proof of concept | Use Hobby to try tracing and playground |
| Team pilot | Add prompt management, datasets and manual evaluation |
| Production | Compare Core/Pro against self-hosting |
| Enterprise platform | Assess Enterprise, self-hosting, permissions and compliance boundaries |

Each stage needs acceptance criteria defined by the adopting team. A proof of concept tests whether the tool can show one failed request clearly. A pilot tests whether the team collaborates inside it. Production is where money and operations enter the decision.

A platform earns adoption not because it is free or popular, but because its workflow saves more than procuring and maintaining it costs. That arithmetic has no universal answer; it depends on the organisation's scale and constraints.
`;export{e as default};