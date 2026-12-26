var e=`---
title: "Apache APISIX as an API gateway: positioning, plugins and fit"
date: 2026-09-03
category: ai-basics
summary: APISIX treats AI gateway features as an extension of plugin-based traffic governance; this analysis sets out that positioning and the conditions under which it fits.
tags: [ai-tooling, apache-apisix]
keywords: [API gateway, AI gateway, plugin architecture, traffic governance, vendor lock-in]
draft: false
---

Comparing APISIX with LiteLLM for the first time produces an immediate difference in experience. LiteLLM installs as a package and takes a few lines of configuration before several model providers answer through one endpoint. APISIX requires starting etcd, writing a route and attaching a plugin; half an hour later the environment is still being assembled. A first-time evaluator easily concludes that the product is too heavy and removes it from the shortlist.

That conclusion has some basis, but it neglects the project's own description. APISIX treats the AI gateway as a capability layered on top rather than as its first identity. It is a dynamic, real-time, high-performance API gateway, and the AI features rest on that foundation. The sentence reads like positioning copy; in practice it determines which row of a selection table the project belongs in.

## Gateway identity and the AI layer

The definition can be stated in one sentence: Apache APISIX is a high-performance, dynamic, plugin-based API gateway, and its AI gateway capabilities build on existing traffic governance, authentication, observability, load balancing and plugin machinery. Three implications follow. The order carries the point: it is an API gateway first and an AI gateway second. What supports AI is a unified gateway governance model rather than a model SDK compatibility layer. AI traffic is treated as a branch of API traffic, not as a separate domain requiring its own control plane.

These three points explain why the front page of the documentation contains routes and plugins rather than a model list. In product language, APISIX argues that an existing gateway estate can extend naturally into the layer that receives AI traffic, not merely that connecting many models is more convenient. The first is a tool proposition, the second a platform proposition; procurement logic and rollout cost differ completely.

## The plugin system as a governance model

The README repeatedly uses a vocabulary: dynamic routing, hot-loading of plugins, authentication, observability, canary release, circuit breaking, metrics and service governance. None of these items is specific to AI; all belong to functions API gateways have performed for years.

The product centre therefore lies in plugin-mediated governance as a working method rather than in any single AI feature. A new requirement is first understood as which plugin to add and at which phase. A new traffic type is first understood as how to incorporate it into the existing governance model. AI capabilities extend the system instead of replacing it. For an organisation that already manages authentication, rate limiting, logging, canary release and traffic mirroring through gateway plugins, adding AI traffic is close to routine, with no change to ownership or review processes. A team without gateway experience must understand a platform much larger than the immediate problem before shipping anything.

Token rate limiting in AI scenarios reuses established algorithms such as the token bucket:

$$
T(t) = \\min\\{C,\\ T(t-\\Delta t) + r\\,\\Delta t\\}
$$

Here $C$ is the bucket capacity, $r$ the token refill rate and $T$ the number of tokens currently available. Requests consume tokens and thereby bound throughput, which shows that rate limiting for AI traffic can reuse general gateway plugins instead of a separate mechanism.

## Capability range and product reasoning

The APISIX AI Gateway page lists a set of capabilities: an open-source LLM gateway and proxy offering model routing, load balancing, retries, fallback, token rate limiting, security and observability, with more than 20 model providers, more than 100 gateway plugins and zero vendor lock-in.

None of these capabilities requires rewriting a gateway. The reasoning underneath is a product judgement: AI traffic should not grow a second control plane; many organisations already possess gateway governance experience worth reusing; and the AI-specific parts lie in new plugin capabilities around tokens, prompts, security and provider selection rather than in replacement of the gateway system. This is also where the AI route is most often misread. Its value lies in absorbing AI-specific requirements into a mature gateway system rather than in reinventing an AI gateway. The consequence is a feature menu that reads as an extension of gateway capability rather than a tool redesigned around model calls; a multi-model setup in a few minutes is not the experience on offer here.

## Fit and exclusion

| Situation | Verdict |
|---|---|
| Enterprises with an API gateway governance tradition | Fits: gateway thinking, process and ownership transfer directly |
| Organisations running both API and AI traffic | Fits: both traffic types can be managed together |
| Teams that value avoiding vendor lock-in | Fits: zero lock-in is stated explicitly on the official page |
| Teams already relying on plugin-based traffic governance | Fits: the strength lies in composing plugins and policies |
| North-south and east-west traffic both need governance | Fits: the README states coverage of both directions |
| Small teams that only want several LLM APIs unified quickly | Usually not: LiteLLM is more direct |
| Teams without API gateway or platform engineering foundations | Usually not: the learning surface is much wider than an access layer |
| Workloads that mainly run local models | Not applicable: that is the LocalAI, vLLM or Ollama range |
| A single AI application with no shared-entry plan | Not applicable: it will feel over-platformed |

The table should not be read as a count of ticks. There is one test: does the organisation already own traffic governance assets that need to be inherited? If so, most of the weight APISIX carries is construction cost another team has already paid. If not, that cost lands on the adopting team.

## Three origins behind the candidates

Placed side by side, the three candidates differ in origin. LiteLLM developed from the access problem of AI applications; Envoy AI Gateway developed along the Envoy and Gateway API platform line; APISIX extended from the mature API gateway world into AI. None of the routes ranks above the others; the difference is what an organisation already holds. An organisation that keeps authentication, rate limiting, canary release and audit at the gateway layer will usually find the third path cheapest to migrate. A team that has not built that layer adopts platform debt on the first day by choosing the third path.

APISIX suits an organisation that lacks not an SDK for calling models but an entrance where model calls, budgets, audit and existing API traffic share one governance fabric. Where that need does not yet exist, the product mainly adds operational work.

## Key points

- APISIX is an API gateway first; its AI gateway capability builds on existing plugin and traffic governance mechanisms.
- The product centre is plugin-based governance: new traffic types join the existing model rather than a new control plane.
- Model routing, fallback and token rate limiting arrive as plugins, continuing the gateway's integration style.
- Whether traffic governance assets already exist determines if the weight is reused value or new burden.
- Teams without platform engineering foundations, or needing only fast unification of LLM APIs, fit an access-layer tool better.
`;export{e as default};