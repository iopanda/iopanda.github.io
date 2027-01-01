var e=`---
title: Positioning differences between Envoy AI Gateway, LiteLLM, Apache APISIX and LocalAI
date: 2026-09-03
category: ai-basics
summary: Comparing four gateway-class products by origin and lead mechanism to show the layer each occupies and the conditions under which it fits.
tags: [ai-tooling, envoy-ai-gateway]
keywords: [Envoy AI Gateway, LiteLLM, Apache APISIX, LocalAI, AI gateway, platform governance]
draft: false
---

Placing the logos of four projects side by side in one AI access architecture diagram is straightforward: all four can sit between applications and models, all four describe themselves as gateways, and the arrows are drawn the same way. Once selection begins, that diagram becomes misleading, because the phrase unified entry point refers to four different things. The difference lies not in the feature table but in the problem each project grew out of. LiteLLM is an AI-native access layer aimed at reducing the work applications do to adapt to several model SDKs. Envoy AI Gateway extends a platform gateway stack, bringing generative AI traffic into the semantics and resource model of Envoy Gateway. Apache APISIX began as a mature cloud-native API gateway and is extending towards AI Gateway. LocalAI sits on the model execution layer, running models locally or in a private environment.

## Origins and positioning

| Dimension | Envoy AI Gateway | LiteLLM | Apache APISIX | LocalAI |
|---|---|---|---|---|
| Origin | Brings GenAI traffic into the Envoy Gateway stack | AI-native unified model entry | A cloud-native API gateway extending into AI Gateway | A self-hosted local AI engine |
| Lead mechanism | Gateway policy plus control and data planes | Provider abstraction plus unified API | API governance plus plugin-based traffic control | Model execution plus one local API |
| Main audience | Platform teams, Kubernetes teams, enterprise AI platforms | AI application teams, young platform teams | Large organisations with an existing API gateway tradition | Private deployment and local inference teams |
| Natural home | Kubernetes and Envoy Gateway | Anywhere a proxy can be deployed | Cloud-native API infrastructure | A local machine or private server |
| Strength | Two-tier gateways, control and data plane split, platform consistency | Fast unification of providers, budgets, fallback and virtual keys | Folding AI into existing API gateway governance | Running a model inside an organisation's own environment |
| Weakness | Steep learning curve and a high platform bar | Skews towards the access layer; governance depth depends on the organisation | Less direct AI-native experience than the first two | Weak at multi-provider platform governance |

The table should be read from the lead mechanism row: gateway policy with control and data planes for Envoy AI Gateway, provider abstraction with a unified API for LiteLLM, API governance with plugin-driven traffic control for APISIX, and model execution for LocalAI. Different lead mechanisms produce the strengths and weaknesses below. Comparing feature lists leads nowhere: all four cover multi-provider support, fallback and rate limiting, and the comparison ends in price and documentation quality. A more discriminating question is whose problem each product solves by default. One aimed at application developers answers with integration speed; one aimed at a platform team answers with whether entry points can be governed and audited in one place.

## Comparison with an application-side access layer

Envoy AI Gateway and LiteLLM overlap most. Both aim for one entry point for AI requests, both support multiple providers and backends, and both provide routing, failure handling and governance, so features alone make them look similar.

What separates them is the origin. LiteLLM addresses how an AI application unifies a dozen model APIs quickly, serving application teams under delivery pressure. Envoy AI Gateway addresses how an organisation's gateway stack absorbs AI traffic, serving teams that already run Kubernetes and Envoy. The first matches the route where an AI team lands first; the second matches a platform team bringing AI under existing infrastructure. To unify a dozen SaaS model APIs quickly or to emphasise the OpenAI-compatible ecosystem, LiteLLM is the smoother choice. With an existing Envoy, Gateway API and Kubernetes platform stack, or with an emphasis on layered entry points and self-hosted cluster governance, Envoy AI Gateway fits more naturally.

## Comparison with an existing API gateway

Envoy AI Gateway and Apache APISIX form a comparison inside the platform camp. APISIX starts from a mature cloud-native API gateway and has explicitly extended towards AI Gateway; Envoy AI Gateway is built more narrowly on top of Envoy Gateway, modelling resources and capabilities specifically for generative AI traffic.

In short, APISIX had an API gateway first and then made room for AI, while Envoy AI Gateway treats AI as a traffic type that needs its own model. That difference matters in practice: an organisation already deep in APISIX usually finds the incremental path smoother, whereas one whose technical centre of gravity sits in Envoy and Gateway API faces less conceptual translation with Envoy AI Gateway.

## Separation from the model execution layer

LocalAI and Envoy AI Gateway are not same-layer competitors; they occupy adjacent layers. LocalAI addresses how a model runs locally or in a private environment, while Envoy AI Gateway addresses how model requests are governed through a platform-level entry point. One manages compute and inference below; the other manages entry and policy above. The two compose: LocalAI can act as the backend model service while Envoy AI Gateway acts as the entry governance and routing layer. When the main pain is GPU capacity, model execution or private inference performance, LocalAI deserves attention first. When the pain is multiple clusters, multiple entry points, security, policy or traffic governance, Envoy AI Gateway becomes relevant.

## Advantages and conditions for exclusion

The competitive advantage of Envoy AI Gateway is not that it has AI features, which all four have. It lies in bringing AI traffic into existing gateway semantics, in the split between control and data planes, in an explicit resource model, in support for self-hosted model clusters, and in a division of work that matches platform teams. Conditions that argue against choosing it first include: no Kubernetes, Envoy and Gateway API foundation; a goal of merely unifying a few SaaS providers quickly; a need mainly for local model execution rather than entry governance; or a product still validating its value and not yet at the platform stage.

A strong platform team does not automatically imply that Envoy AI Gateway is the right choice; platform capability and the location of the current bottleneck are separate questions. When the most pressing pain is connecting multiple providers, testing models and giving application teams a unified interface quickly, LiteLLM may show results sooner. The decision depends on whether the most expensive complexity today lies in integration speed or in platform governance.
`;export{e as default};