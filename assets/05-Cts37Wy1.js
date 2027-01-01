var e=`---
title: Langfuse adoption in six organisations: Canva, Khan Academy, Merck, SumUp, Hugging Face and Cresta
date: 2026-09-03
category: ai-basics
summary: Six public cases show Langfuse landing on different layers: a cross-role support workbench, a Go-stack observability layer, an enterprise platform component and a multi-tenant backend.
tags: [ai-tooling, langfuse]
keywords: [Langfuse, AI observability, case study, LLM evaluation, self-hosting]
draft: false
---

The Langfuse customer page lists a row of names, easy to read as an integration inventory of who wired in an SDK and who enabled which feature. The same tool occupies different positions in different organisations. Canva treats it as a cross-role support workbench, Khan Academy uses it to fill the observability gap in a Go stack, Merck makes it part of enterprise GenAI platform permissions and orchestration, SumUp relies on it for the path from PoC to global rollout, Hugging Face uses it to review an unattended agent, and Cresta runs it as the observability backend for multi-tenant, multi-service pipelines.

The cases differ in disclosure: some publish definite business results, others describe adoption and key gains. Only publicly verifiable material follows; no figure is filled in for anything undisclosed.

## Layers of adoption

The same tracing capability can sit on different layers of an organisation. One position serves cross-role collaboration, one fills a gap in an existing stack, one becomes a component of an enterprise platform, and one carries multi-tenant isolation and compliance. The layer determines who uses the product inside the organisation, which systems it sits beside, and where adoption cost lands.

## A cross-role support surface

Canva builds and operates its Agentic Support Experience on Langfuse, across two systems called Help Assistant and OmniAgent; Canva itself has more than 250 million monthly active users. The difficulty comes from the shape of the system rather than the model: multiple layers, many tools and sub-agents, Java and Python stacks side by side, and quality work shared by product, QA, content design and domain experts as well as engineers. Canva connects the Java side through OpenTelemetry and the Python ML workers through the Langfuse Python SDK, putting both support systems on one platform. Prompt Management, Tracing, Playground and Evals are in actual use, and non-technical staff participate in evaluator configuration. The public statement is that Langfuse helped the team balance engineering requirements with non-technical domain expertise.

SumUp works at another scale: first-line AI support for 4 million merchants across 35+ markets. Multi-market and multilingual rules, privacy and security requirements specific to financial services, and conversation paths built from follow-ups, clarifications and multi-system lookups make the problem far harder than single-turn Q&A. SumUp began on Self-Hosting during the PoC and moved to Langfuse Cloud for operational reliability as the system approached production and widened rollout. Twenty-five users across Engineering, Support Operations, Content and Q&A work with it daily. Published results: 50% of conversations diverted from human agents, about 300,000 fewer manual merchant requests per month, and expansion to 35+ markets within 18 months.

The trade-off between early self-hosting and later migration needs accounting. The PoC stage avoids procurement and approval delays; the expansion stage avoids carrying reliability alone. The price is migration effort and cross-functional processes agreed in advance.

## Stack constraints and platform boundaries

Khan Academy is unusual in having already gone deep on Go infrastructure while most AI tracing tools depend on a specific SDK or wrapper. The team used Langfuse's open API to build its own Golang client rather than rewrite services or migrate stacks for observability. After the April 2024 deployment, adoption grew to seven product teams, four infrastructure teams and more than 100 users. Published gains: a basic tool for developers to understand an AI implementation, no need to build tracing infrastructure in-house, and no fragmentation of observability tooling across the organisation.

The lesson extends to mature organisations. A system already running on its main stack rarely re-architects for a new tool; observability spreads when it can attach at the edge through an open API.

Merck illustrates the platform component. Merck runs Langfuse for more than 80 AI project teams worldwide, with 200+ regular users and more than 300 GenAI use cases in total. The business spans Healthcare, Life Science and Electronics, and use cases sit in R&D, manufacturing, commercial and security functions, with high requirements for security, data sovereignty and auditability. Merck built a use case portal, automated pipelines and Langfuse's API-first capabilities into unified orchestration, so approved teams are provisioned with access and resources automatically; it self-hosts Langfuse to satisfy pharma-grade data sovereignty and security requirements. The published landing point: about 80 use cases running on Langfuse, 200+ regular users, and the claim that it turns black-box models into auditable, optimisable assets.

That approach costs heavily: platform orchestration, permission automation and enterprise self-hosting all need long-term maintenance. In return, dozens of project teams share one observability method instead of rebuilding it.

## Multi-service pipelines and asynchronous agents

Cresta's difficulty is the pipeline. Its contact-centre agent passes through intent detection, knowledge retrieval, tool execution and safety validation across services, and for such a system a 200 OK does not prove health. Cresta self-hosts Langfuse, co-located per Kubernetes cluster, isolates traces with per-customer organisations and projects, and propagates trace context through gRPC metadata so cross-service, cross-language calls reconstruct into one complete trace. Published results: a clear speed-up in testing, learning, improving LLM behaviour and building agents, while cross-customer data isolation and full data sovereignty are met.

Hugging Face is not a chat-assistant case. Machine learning engineer Niels Rogge uses Langfuse to support an overnight agent that finds open models and datasets not yet on the Hugging Face Hub and prompts authors to open an issue or PR. The agent processes 100 to 350 arXiv papers a day, each involving several LLM calls. Without visibility, it is hard to explain why it made a particular classification or outreach decision. Niels wired the Langfuse Python SDK into the agent, used the arXiv ID as the session identifier, turned each paper's run into its own trace, and recorded the four LLM steps as observations. Agent decisions became reviewable step by step rather than through the final action alone. Published results: after two rounds of error analysis and fixes, the agent received only two negative comments across thousands of issue and PR interactions.

## Common pattern and organisational value

| Organisation | The role Langfuse plays |
|---|---|
| Canva | A cross-functional AI support workbench |
| Khan Academy | An AI observability platform inside a Go stack |
| Merck | A unified observability and evaluation layer in an enterprise GenAI platform |
| SumUp | An AI support quality platform from PoC to global rollout |
| Hugging Face | An explainable debugging layer for an asynchronous agent |
| Cresta | An observability backend for a multi-tenant, multi-service agent platform |

The six span design platforms, education AI, pharma and global enterprise platforms, fintech support, the open-model ecosystem and contact-centre enterprise AI. Their commonalities hold across that range: none is a single-prompt demo, all are in real business systems; each needs AI quality collaboration across roles, systems or teams; each treats Langfuse as an observability, evaluation and prompt workbench rather than a log tool; and the payoff shows in debugging speed, collaboration, compliance and scaling.

What these cases value is not the existence of a trace page but whether AI behaviour can become an asset the organisation can govern. Once an AI system reaches production, teams need cross-team debugging, collaboration across roles, compliance, continuous improvement, and model behaviour that can be audited, reviewed and improved. That layer is where Langfuse earns its place.
`;export{e as default};