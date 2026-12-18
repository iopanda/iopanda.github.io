var e=`---
title: LiteLLM integration roles in five open-source projects
date: 2026-09-03
category: ai-basics
summary: A review of how OpenHands, OpenAI Agents SDK, Google ADK, Aider, and CrewAI place LiteLLM at the model-access layer in public documentation.
tags: [ai-tooling, litellm]
keywords: [LiteLLM, model gateway, OpenHands, OpenAI Agents SDK, Aider, CrewAI]
draft: false
---

Near the end of an AI product's dependency list, LiteLLM often appears: not on the first screen, not in the navigation, and rarely in product marketing. Yet if a product claims to support many models, LiteLLM is usually among the dependencies.

A landing page says little about the value of an infrastructure component; the way other products choose to adopt it says more. The five cases below all have public documentation describing where LiteLLM appears and how it is integrated. They belong to a coding agent, an agent SDK, an agent framework, a command-line tool, and a workflow framework. Each places LiteLLM in the same role: the layer that absorbs model-access complexity. The cost and benefit notes are reasoned from the adopter's side and do not rely on any internal financial data.

## Coding agents and command-line tools

OpenHands is an open platform for coding agents, and its documentation keeps a dedicated LiteLLM Proxy page. Coding agents are sensitive to model quality, latency, region, and cost; if OpenHands adapted each provider in depth itself, maintenance cost would expand quickly. The documented path is to deploy a LiteLLM proxy, then set Custom Model in OpenHands to \`litellm_proxy/<model-name>\` with a Base URL and API Key. The documentation states that any model the proxy is configured to handle is supported.

That promise matters because model coverage becomes a property of proxy configuration, so product code no longer changes for each provider. The cost is one more proxy to operate and basic gateway skills to maintain. The gain is that coverage moves from code to configuration, which makes model canaries, plan tiers, and failover easier to implement. LiteLLM serves as the unified model entry point here, allowing OpenHands to spend effort on coding-agent capability instead of a provider adapter matrix.

Aider takes the integration further. Its documentation states that Aider uses the \`litellm\` package to connect to hundreds of other models and directs users to LiteLLM's provider documentation. If an AI coding command-line tool maintained its own provider coverage, that work would consume product development resources. The cost is that debugging must distinguish three layers: the CLI, LiteLLM, and the upstream provider. The gain is broad coverage. LiteLLM acts here as an ecosystem multiplier.

## Decoupling models from agent frameworks

The official OpenAI Agents SDK documentation includes a separate LiteLLM page and lists it as part of the model and provider path. Teams that want Agents, Tools, Handoffs, Sessions, and Tracing usually do not want framework selection to lock in a model vendor. The pattern is to keep the SDK on top and delegate model access to LiteLLM underneath.

The cost is equally explicit: adding a gateway layer means compatibility testing against SDK releases. The value of this case is a single judgment: it prevents framework selection and model selection from being forced into the same decision. An enterprise agent platform eventually has to separate those choices, and separating them earlier is cheaper.

Google ADK poses the same problem more directly. Its model documentation states that models outside the Google ecosystem, or models requiring special client configuration, can be reached through a wrapper class such as \`LiteLlm\`. A team may value the ADK agent development experience while its business requirements extend beyond Google's own models. ADK supplies the wrapper and injects it as \`model\` in the agent configuration to gain broader compatibility. For ADK, this reduces the work of natively maintaining many provider integrations. LiteLLM is a cross-ecosystem compatibility layer rather than the main framework; platform roadmap and model roadmap separate, and less has to be removed during migration.

## Fallback for long-tail providers

CrewAI states its position plainly: mainstream providers use native SDK integrations, and other providers use LiteLLM as a flexible fallback. A multi-agent and workflow framework must satisfy two demands at once: deep support for mainstream providers and coverage of the long tail.

CrewAI recommends installing \`crewai[litellm]\` for non-native providers and using LiteLLM's provider documentation to widen coverage. Building the core path in-house while outsourcing the long tail is a mature product strategy: go deep on common providers and leave the rest to a component willing to maintain adapters over time. The split therefore appears as native first and fallback second, not as routing everything through LiteLLM. The cost is an extra dependency and compatibility verification; the gain is preserving native quality without leaving gaps at the edge. For adopters, choosing CrewAI does not stall when an obscure provider is required.

## Integration roles and shared structure

The five projects span different domains yet follow one structure. None wants to maintain a complete provider adapter matrix; LiteLLM sits at the model-access layer in all of them; after integration, switching models resembles a configuration change rather than a product rewrite; and the component rarely appears where users look first, while frequently providing critical backend support.

| Project | LiteLLM's role |
|---|---|
| OpenHands | unified model entry point |
| OpenAI Agents SDK | model vendor decoupling layer |
| Google ADK | cross-ecosystem compatibility layer |
| Aider | ecosystem multiplier |
| CrewAI | fallback for long-tail providers |

Adopting this layer removes the model matrix as a variable in product code: adding a provider becomes a configuration release rather than a version iteration.

## Backend extensibility

The least visible component in an interface can carry a critical role in platform evolution because it addresses backend extensibility rather than front-end interaction. Users may never touch it directly, yet without this layer model switching, cost governance, provider expansion, and long-tail compatibility become slower, more expensive, and harder to maintain.

When a component never appears in any interface yet is adopted by five frameworks from different domains, what it absorbs is rarely a single feature. It is the integration work none of them wanted to implement twice.
`;export{e as default};