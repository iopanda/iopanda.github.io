var e=`---
title: Positioning LiteLLM beside Envoy AI Gateway, Apache APISIX, and LocalAI
date: 2026-09-03
category: ai-basics
summary: A comparison of LiteLLM, Envoy AI Gateway, Apache APISIX, and LocalAI by starting point and where each places operational complexity.
tags: [ai-tooling, litellm]
keywords: [LiteLLM, Envoy AI Gateway, Apache APISIX, LocalAI, AI gateway, model routing]
draft: false
---

Placed side by side in a feature matrix, LiteLLM, Envoy AI Gateway, Apache APISIX, and LocalAI produce little differentiation: unified endpoints, access control, routing, observability, and deployment options exist in some form for all four. A matrix records whether a capability exists. Selection depends on how a product arrived at that capability, what it assumes about its adopter, and which layer absorbs complexity.

This section compares the four products by original starting point. All four mediate model calls, but their positions differ: AI application access, platform infrastructure extension, general API governance, and local inference runtime. A comparison that ignores this distinction remains a list of similar checkboxes.

## Starting points determine defaults

LiteLLM was built for engineers writing AI applications; it assumes that a complete platform may be absent but that many providers must be connected. Envoy AI Gateway serves platform engineering teams that already run Kubernetes and the Gateway API and govern traffic through policies and gateway rules. Apache APISIX serves larger organizations where an API gateway, authentication, plugins, and traffic governance already exist. LocalAI serves teams driven by private deployment and offline requirements.

The first audience fixes the defaults, and the defaults determine how much must be added before the product works. Their relative positions are as follows:

| Dimension | LiteLLM | Envoy AI Gateway | Apache APISIX | LocalAI |
|---|---|---|---|---|
| Starting point | AI-native unified model entry point | Generative AI access built on Envoy Gateway | Cloud-native API gateway extending toward AI | Self-hosted local AI engine |
| Protagonist | provider abstraction and AI gateway | gateway policy and platform ingress | API governance and plugin-based traffic control | local model runtime and unified API |
| Best fit | AI application teams, platform startups | Organizations already on Envoy, Kubernetes, and platform engineering | Large organizations with a mature API gateway practice | Teams whose first problem is local inference |
| Getting started | fast | medium | medium | medium |
| Unified multi-provider experience | strong | medium | medium | weak to medium |
| AI-aware operations | strong | medium | medium | weak |
| Local model runtime | indirect | none | none | strong |
| Main weakness | fast release cadence, broad surface | high platform prerequisite | less direct AI-native experience | weak at multi-provider governance |

The weakness column carries more information than the strength columns. LiteLLM's weakness is a fast release cadence and a broad surface, which indicates a product that evolves quickly and keeps expanding scope. Envoy AI Gateway has a platform prerequisite, Apache APISIX has a less direct AI-native experience, and LocalAI is not built for governing many providers. Selection often comes down to the weakness an organization can tolerate.

## Platform extension: Envoy AI Gateway

Envoy AI Gateway places generative AI services inside the Envoy Gateway infrastructure line. That choice fits organizations already deep in Kubernetes, with a Gateway API and Envoy platform team, governing traffic through policies and platform interfaces. In such organizations, AI traffic is another class of ingress covered by policy rather than a separate species.

LiteLLM builds in the opposite order: unify model providers first, then add budgets, keys, fallbacks, and routing. The two orders produce different time to value. A mature platform organization can reuse existing traffic governance along the Envoy route; an organization starting from AI applications usually reaches a usable unified calling surface sooner with LiteLLM. The difference is which layer carries the complexity.

## API governance extended toward AI: Apache APISIX

Apache APISIX starts as a cloud-native API gateway, with an official position covering both API gateway and AI gateway usage. When AI calls are treated as part of the enterprise API estate and existing plugins, authentication, security, auditing, and routing should be reused, APISIX is the closer fit. When the primary need is a unified calling surface across many providers plus AI-aware budget, fallback, and model routing, LiteLLM offers the shorter path.

Reuse matters less for feature count than for not rebuilding authentication, auditing, and rate limiting. The two products therefore follow opposite sequences of evolution: APISIX established gateway governance first and extended toward AI; LiteLLM addressed model integration first and grew into a gateway form. The former is API-native, the latter AI-native.

## Self-hosted runtime: LocalAI

LocalAI is an open-source AI engine first, focused on running models locally or in private environments behind a unified API. It answers how a model runs on owned hardware, how dependence on cloud providers is reduced, and how private or offline deployment is supported. Its unified API covers the set of locally running models, which is a different layer from a cross-provider entry point.

The two are better understood as stacked layers: LocalAI runs models, LiteLLM unifies and governs access. Organizations needing both local and cloud entry points usually combine them, with LiteLLM aggregating sources and LocalAI supplying local inference.

## Selecting by the most urgent complexity

Once the primary problem is stated plainly, the choice reduces to the following table:

| Primary problem | Route to consider first |
|---|---|
| Unify a large set of cloud model providers quickly | LiteLLM |
| The organization already depends on Envoy, Kubernetes, and the Gateway API | Envoy AI Gateway |
| The organization already has mature API gateway governance | Apache APISIX |
| Local private inference and self-hosting come first | LocalAI |
| Both local and cloud model entry points must be unified | LocalAI combined with LiteLLM |

A common misreading deserves correction: a strong platform team does not by itself make LiteLLM irrelevant. Platform strength only means the organization can absorb AI traffic into general infrastructure. If AI applications are multiplying, providers are numerous, and business teams need a unified entry point immediately, LiteLLM can still be the fastest front layer for business value.

LiteLLM's advantage is not routing as such; it is that model access became a middle-layer product that developers find convenient and platforms can accept. It fits neither the heaviest platform organization nor the lightest single-application team, but an organization with several AI applications, a need to switch models, AI traffic not yet fully governed by the platform stack, and a preference for availability first, stability second, governance third. The deciding variable is not platform strength but where the most urgent complexity sits.
`;export{e as default};