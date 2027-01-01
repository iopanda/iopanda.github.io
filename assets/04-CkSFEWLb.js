var e=`---
title: Positioning model entry products: APISIX, LiteLLM, Envoy AI Gateway and LocalAI
date: 2026-09-03
category: ai-basics
summary: Comparing APISIX with LiteLLM, Envoy AI Gateway and LocalAI by their origin, showing how each route models traffic and when it fits.
tags: [ai-tooling, apache-apisix]
keywords: [AI gateway, LiteLLM, Envoy AI Gateway, LocalAI, product selection]
draft: false
---

Placed side by side, four products all claim a unified model endpoint, all speak to multiple providers, and all offer rate limiting, authentication and logging. Scored feature by feature, the conclusion collapses into a statement with little information: the capabilities are all present. The scoring sheet is the problem. Feature rows are horizontal slices through mature products; what actually separates them is vertical, namely which kind of system each grew out of. LiteLLM came from an AI-native access layer, Envoy AI Gateway from the Envoy and Gateway API platform route, APISIX from a mature API gateway tradition, and LocalAI from local inference runtimes. Once the origin is known, later design choices can be explained.

## Product origin and core abstraction

| Dimension | Apache APISIX | LiteLLM | Envoy AI Gateway | LocalAI |
|---|---|---|---|---|
| Origin | an API gateway extending toward AI | AI-native unified model entry | Envoy Gateway taking on generative AI traffic | a self-hosted local AI engine |
| Core abstraction | plugin-based traffic governance | provider abstraction and a unified API | control plane, data plane and gateway policy | model execution and a local API |
| Built for | organisations with an API platform tradition | AI application teams and platform startups | Kubernetes and Envoy platform teams | private and local inference teams |
| Strength | merging API and AI traffic, plugin ecosystem, maturity | speed of multi-provider onboarding | layered platform governance, self-hosted model entry | running models locally |
| Weakness | not direct enough for pure AI teams | less platform depth than heavy gateways | a higher platform barrier | does not solve multi-provider platform governance |

The most informative row is core abstraction. Positioning addresses architects, but engineering teams work daily with the abstraction layer, the resource model, plugins and the runtime. That row determines what must be learned at the start and which layer can be changed when something breaks.

## API-native and AI-native paths

LiteLLM and APISIX are compared most often because they really do cover two parts of the same job: both sit in front of models and hide provider differences from applications.

The difference is order. LiteLLM starts with how an AI team can unify several providers quickly; the abstraction layer is its origin and platform governance comes later. APISIX starts with how an organisation governs traffic through one system, then admits AI as one more traffic type; plugins and gateway rules are the origin and provider abstraction was added afterwards. That explains why a pure AI team finds APISIX indirect and a platform team finds LiteLLM shallow.

The order also changes who owns policy. With LiteLLM, model choice, retry counts and budget definitions tend to be set by the people writing application code. Changes are fast, but each service can grow its own conventions. With APISIX, those policies enter gateway configuration, pass review and go through release. Changes are slower, and the organisation gets one consistent rule set.

Selection therefore rarely hinges on the feature list. If the core need is unifying a dozen model APIs within two weeks, LiteLLM is the shorter path. If the core need is one authentication, rate limit and audit story for both API and AI traffic, APISIX fits more naturally. Put briefly, LiteLLM is closer to an accelerator for AI teams; APISIX is closer to a continuation line for platform teams.

## Two expressions of the platform route

Envoy AI Gateway and APISIX differ less in whether they are platform products than in how platform-ness is expressed.

Envoy models AI explicitly: control plane and data plane are separate, and objects such as AIGatewayRoute and AIServiceBackend describe AI traffic directly. The intent is a dedicated platform entry for generative AI traffic. APISIX changes the existing model as little as possible, folding AI into the established gateway and plugin system so that the original gateway learns to handle a new traffic type.

The consequence is positional. An organisation already in the Envoy and Gateway API world advances along existing rails with the Envoy route. An organisation already in APISIX or a conventional API gateway tradition pays less incremental cost with APISIX, because authentication, release and monitoring do not need to be rebuilt.

## Stacked layers rather than peers

Including LocalAI in this comparison is a category mismatch.

LocalAI answers how models run locally or in a private environment; its output is a local engine that serves models. APISIX answers how those model endpoints and the surrounding AI traffic are governed; its output is policy at the entry layer. One sits below, the other above.

Because they are not peers, their usual relationship is composition. LocalAI exposes local models as an API, and APISIX accepts both external providers and local models at the entry point, then applies authentication, rate limiting, logging and auditing in one place. Scored as competitors, LocalAI appears to lack multi-provider governance, which is correct and useless.

## Competitive strengths and poor-fit situations

APISIX is strongest not because an AI feature is novel but because of more basic properties: it has long carried traffic governance duty, its plugin ecosystem is mature, it manages API and AI traffic together, the no-vendor-lock-in claim holds, and organisations with a platform tradition face low migration cost.

Conversely, several situations make it a poor first choice: unifying a small number of models quickly, a team with no API gateway operating experience, a goal of local inference rather than entry governance, or a project still at the single-application experiment stage. In each, adopting a full gateway system is a platform-sized answer to a smaller problem.

The fact that an organisation already runs APISIX changes the conclusion substantially, because authentication, rate limits, logging, plugin development, operations processes, institutional memory and the release pipeline are probably already in place. Extending APISIX for AI traffic meets far less organisational resistance than introducing a new gateway system. Selection compares not only product capabilities but also the friction each route meets inside the organisation.
`;export{e as default};