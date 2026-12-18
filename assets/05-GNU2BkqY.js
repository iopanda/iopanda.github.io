var e=`---
title: Phoenix across six platforms: a back-end observability layer
date: 2026-09-03
category: ai-basics
summary: How Dify, Flowise, LiteLLM, Envoy AI Gateway, BeeAI and Prompt Flow integrate Phoenix, and what the public documentation does and does not establish.
tags: [ai-tooling, phoenix]
keywords: [Phoenix, LLM observability, distributed tracing, prompt evaluation, AI gateway]
draft: false
---

Arize's customer page names relatively few enterprises using Phoenix. Integration documentation presents a different picture: Dify, Flowise, LiteLLM, Envoy AI Gateway, BeeAI and Prompt Flow each describe a Phoenix integration, either in their own documentation or on one of Phoenix's platform pages. The analysis below uses those public documents to locate Phoenix within each product's architecture and to separate verifiable integration facts from inferences about product benefit.

## Evidence and its limits

The six cases come from two sources: observability and integration sections in the platforms' own documentation, and platform integration entries in Phoenix's documentation, such as the Flowise Tracing and Prompt Flow Tracing pages. Together they support a narrow and explicit conclusion: the platform provides an official path for moving runtime data into Phoenix. With isolated exceptions, none of the cases publishes return-on-investment figures, so adoption and inferred benefit deserve separate statements.

Phoenix has fewer named enterprise cases than integration pages, and that gap is itself informative: diffusion runs through access instructions in platform documentation rather than through a customer wall. An official integration page can demonstrate compatibility and a support commitment; it does not by itself demonstrate large-scale production use. Writing that the platform has fully adopted Phoenix would overstate what the evidence supports.

## Low-code and visual workflow platforms

Dify's Integrate with Phoenix guide lists Phoenix among external monitoring and operations tools and states that workflow and chatflow traces are sent to Phoenix. There are two routes, a self-hosted Phoenix instance and Phoenix Cloud; once the API key and the space or endpoint are entered in the application configuration, server-side traces begin to flow. A low-code platform makes prototypes cheap and leaves the cost after launch: without fine-grained traces, evaluation and debugging, a team cannot explain why an application fails or which component deserves attention. Phoenix serves as an engineering-grade quality layer outside Dify itself.

Flowise belongs to the same category with a stronger visual emphasis. A dedicated Flowise Tracing page in Phoenix's documentation lists Flowise as a supported platform. As chatflows and agentflows grow, node behavior, call cost, tool interaction and failure paths stop being readable through inspection or shallow logs; shipping runtime traces to Phoenix yields finer-grained flow execution records for evaluation and troubleshooting. The case shows that Phoenix reaches both code frameworks and visual workflow builders, occupying the role of a platform-level tracing back end.

## Gateways and infrastructure

LiteLLM's observability documentation carries a standalone Arize Phoenix page, states that traces can be sent to Phoenix, and describes Phoenix and Arize AX with separate callbacks, credentials and endpoints. A unified gateway solves multi-provider access but does not solve visibility: without traces, a platform team cannot say which model served a request, where a failure occurred, why a fallback fired, or which class of request costs most. LiteLLM uses an \`arize_phoenix\` callback with OpenTelemetry-related configuration to route proxy-side traces to Phoenix's collector endpoint. Here Phoenix is the observation back end for an AI gateway, not an in-app component.

Envoy AI Gateway sits closer to the entry layer. The \`aigw\` README offers a Quick Start with OpenTelemetry and calls out Arize Phoenix as an LLM-specific observability option; it supplies docker-compose and OTel export configuration that send gateway traces to Phoenix, where the UI shows the full path from an OpenAI client through the gateway. The pain is again visibility: which handling stages a request passes inside the gateway, which provider, route or upstream failed, and how tool traffic relates to model traffic.

## Agent and orchestration platforms

BeeAI appears in the Platforms section of the Phoenix README, linked to BeeAI's own observability and agents traceability documentation. A typical multi-agent symptom is that only final output remains visible while paths through individual agents, tools and handoffs disappear, which raises debugging and evaluation costs. BeeAI connects observability and traceability to the Phoenix route, which amounts to treating it as the practical back end for agent tracing. No business return is published, yet a place in the platform integration list together with matching documentation on the partner side is a strong adoption signal.

Prompt Flow gets a dedicated Prompt Flow Tracing page in Phoenix's docs. Workflow orchestration platforms focus on flow and prompt orchestration, and the more complex the flow, the greater the need for a back end that understands LLM spans, evaluation and runtime behavior. Phoenix provides the tracing route so behavior during workflow execution can be captured, reviewed and analyzed. The case shows that Phoenix applies to orchestration platforms as well, rather than only to one SDK community.

## A shared role and its integration cost

| Platform | Integration cost | Capability gained |
|---|---|---|
| Dify | maintain an extra observability and evaluation back end | from fast construction to diagnosis and continuous improvement |
| Flowise | adopt Phoenix as a quality platform | structured visibility and debugging for flow runtime |
| LiteLLM | add trace and export configuration at the gateway | diagnosis, evaluation and failure review across model entries |
| Envoy AI Gateway | configure OTel and extra services | LLM-specific observability at the entry layer |
| BeeAI | add tracing, instrumentation and a back-end platform | explainability and troubleshooting for complex agent systems |
| Prompt Flow | add one more tracing back end | execution records observable in detail rather than drawn as a flow chart |

| Platform | Role played by Phoenix |
|---|---|
| Dify | engineering-grade quality back end for a low-code LLM platform |
| Flowise | tracing back end for a visual flow and agent platform |
| LiteLLM | observability back end for a multi-model gateway |
| Envoy AI Gateway | LLM-specific observability back end at the infrastructure entry layer |
| BeeAI | traceability back end for a multi-agent platform |
| Prompt Flow | tracing back end for a workflow orchestration platform |

The six platforms cover low-code application platforms, visual agent and workflow builders, multi-model gateways, AI gateway infrastructure, multi-agent platforms and workflow orchestration. Their commonalities converge: each has a product surface of its own rather than being a thin SDK wrapper; each needs an external quality layer that understands AI semantics; and Phoenix usually sits behind the product as an observability and evaluation substrate. A general-purpose APM system can ingest spans, but it does not model the relationships among agents, tools, retrieval and prompts.

Architecturally, Phoenix serves the observability and verifiability needs of platform and engineering teams rather than end-user interaction. The product in front can change names; once real complexity arrives, the quality layer behind it is difficult to omit. Cost and capability should be assessed together: all six platforms spend integration and maintenance effort to convert undecidable states into queryable, comparable records.

## Key points

- Official integration pages establish compatibility and support paths, not large-scale production adoption.
- Dify and Flowise use Phoenix as a quality and tracing layer outside their low-code and visual surfaces.
- LiteLLM and Envoy AI Gateway place Phoenix at the gateway and infrastructure entry layers.
- BeeAI and Prompt Flow connect agent and workflow execution traces to Phoenix.
- The shared motivation is converting hard-to-diagnose runtime behavior into comparable records.
`;export{e as default};