var e=`---
title: Envoy AI Gateway positioning and the two-tier gateway pattern
date: 2026-09-03
category: ai-basics
summary: How Envoy AI Gateway's traffic-governance starting point, two-tier gateway pattern, default audience, and adoption boundaries are defined.
tags: [ai-tooling, envoy-ai-gateway]
keywords: [Envoy AI Gateway, two-tier gateway pattern, platform engineering, AI traffic governance, LiteLLM]
draft: false
---

"How many model providers does an AI gateway support" is a common question for platform teams and an easy one to answer poorly. Provider lists change every few weeks, and memorizing them does not produce a stable conclusion. The opening of the Envoy AI Gateway README offers a more accurate description: it is an open-source project that uses Envoy Gateway to handle request traffic from application clients to generative AI services. The subject of that sentence is traffic, not models.

The description carries three claims. It is a gateway first, not an SDK; it builds on platform capabilities including Envoy, Kubernetes, and Gateway API; and it covers both SaaS model access and the entry to a self-hosted model serving cluster. Its starting point is platform engineering: the objective is to make all AI traffic in an organization uniform, secure, and controllable, rather than to shorten one development team's integration path.

This fixes the order of governance and connectivity. Most access approaches connect models first and add governance afterwards; this project treats governance as a premise and connects models beneath it. In an organization with one application and few engineers the difference is limited; with many teams and applications the outcomes diverge substantially.

## The two-tier gateway pattern

The README describes the usage model as a two-tier gateway pattern, its most distinctive design. The Tier One Gateway is the central entry point and handles authentication, top-level routing, and global rate limiting. The Tier Two Gateway performs fine-grained control as traffic enters a self-hosted model serving cluster, including an endpoint picker that works with inference optimization.

The layering maps to two classes of responsibility in large organizations. The first tier owns organization-level ingress, permissions, and global policy; the second owns model pools and performance scheduling. Complexity does not accumulate entirely at the front door, and the model cluster never has to be exposed directly to the business side.

The endpoint picker illustrates the tradeoff. Choosing an inference endpoint requires awareness of replica counts and queue lengths, information outside the scope of an organization-level entry point. Placed at the cluster entry, it stays close to the models without exposing low-level detail to application teams. The same decision carries a different cost profile depending on which layer owns it. The pattern also differs in kind from a single proxy holding multiple provider keys: the latter forwards requests, while the former provides a governable layering of traffic infrastructure in which admission, routing, consumption metering, and fallback each have an owner.

## Default audience and platform assumptions

The official Overview lists goals with a clear enterprise context: unified routing and management of LLM and AI traffic, automatic failover, end-to-end security, usage limiting, observability, and a foundation on the well-tested Envoy Proxy. The vocabulary addresses platform teams rather than individual application developers.

The natural user already runs workloads on Kubernetes, operates Envoy Gateway or Gateway API with platform engineering capability, connects both external providers and self-hosted model services, and holds unified requirements for authentication, policy, rate limiting, security, and observability. The product serves platform, infrastructure, and enterprise AI platform teams ahead of any single AI application group.

That also explains the documentation. It does not begin with the first API call but starts with how resources are organized and what the control plane and data plane each own; the tone is part of the positioning. The core value consequently lies not in the number of supported providers, since broad support is table stakes rather than a differentiator. The value lies in folding AI traffic into the existing cloud-native governance model, so authentication, rate limiting, security, and resource orchestration run on standard paths under a control plane and data plane, compatible with both external providers and self-hosted entry points.

## Adoption conditions and signs of over-engineering

| Situation | Why it fits |
|---|---|
| A unified enterprise AI entry point | Tier One carries unified authentication, global routing, and rate limiting |
| A self-hosted cluster mixed with external providers | Tier Two and self-hosted model serving form part of the official main line |
| Envoy, Envoy Gateway, or Gateway API already in use | Existing platform capabilities can be reused |
| Policy governance and platform standardization | CRDs, control plane, and data plane suit collaboration across large teams |
| Merging AI access with general API governance | The route remains a gateway route rather than a pure AI SDK route |

Teams that should not start here are equally identifiable: a single application on a single provider in an early phase; teams without Kubernetes or Envoy capability; teams whose goal is rapid comparison of SaaS providers; workloads whose primary aim is local inference, which is closer to the problem LocalAI, vLLM, or Ollama address. LiteLLM usually offers a more direct integration path in those cases.

Over-engineering has a recognizable symptom: two gateway tiers built in advance for one application and one call path. The layers resolve no existing problem and expand a single configuration into a platform; the operating cost becomes visible at the first Envoy Gateway upgrade.

## The boundary with LiteLLM

Comparing the two, the key difference is the default audience. LiteLLM defaults to AI application teams that need model access unified quickly; Envoy AI Gateway defaults to platform teams that need AI traffic returned to the governance context of organizational infrastructure. Teams choosing the latter usually ask three organizational questions: how AI traffic enters the existing platform edge, how the self-hosted model cluster is governed, and how authentication, rate limiting, observability, and policy are unified. A single SDK cannot answer those.

Two gateway tiers act as leverage for large organizations and as a burden for small teams. The cause is that the pattern tends to engineer complexity that does not yet exist, not that the design is flawed. Adoption decisions should first identify which layer holds the most expensive complexity today, then assess whether platform capability matches.
`;export{e as default};