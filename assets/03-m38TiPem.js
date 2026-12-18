var e=`---
title: The agent serving control plane: reasoning parsers, conversation state and routing
date: 2026-09-04
category: ai-basics
summary: Reasoning parsers, conversation storage, MCP and cache-aware routing move into the control plane, giving agent state and tools a defined owner.
tags: [framework, inference, serving, sglang, agent, tools]
keywords: [agentic serving, tool use, MCP, cache-aware routing, conversation state]
draft: false
---

Single-turn question answering is straightforward to design in a serving system: a request arrives, the prompt enters, tokens are emitted, and the connection closes. Once the model begins calling tools, waiting for results and deciding on the next action, that design shows its limits. The limitation is not GPU speed but the absence of a place in a native inference engine for questions such as which conversation a request belongs to, where the previous tool result is stored, and whether reasoning should be returned to the user or only to the scheduler.

SGLang develops in this direction explicitly. Its README lists reasoning parsers, tool use and an RL rollout backbone, while the sgl-model-gateway README brings MCP, conversation storage, a tool parser, a reasoning parser and router policies into a formal control plane. The question it addresses is thus where the runtime boundary lies when the model becomes a participant in a workflow rather than a single-turn answerer.

## From tokens to conversations

Agent scenarios change the key objects: conversation state, tool calls, reasoning extraction, multi-turn routing and access to external capabilities. None of these can be represented by a single string. If the inference engine can only accept a prompt and return text, all of them fall back to the application layer, which must maintain a conversation table, decide which tool to call on each turn, extract reasoning and tool calls from raw text, and select the worker for each request. Glue logic then grows quickly and reimplements the same function everywhere.

The difficulty usually lies not in the quality of the glue code but in its position. Logic in the application layer sees only its own segment: not the retry upstream, not the scheduling downstream. Each local decision is reasonable, yet the combination conflicts. The same tool-parsing rules end up written once in the gateway, once in an evaluation script and once in the production agent framework; one differing field can consume a day. This also explains a familiar latency pattern: each individual model call is fast while the end-to-end path is slow. Decomposition shows time spent on conversation reconstruction, serial waits for tools, and re-prefilling after routing to the wrong worker. These costs are absent from the model's timer and therefore from per-call metrics.

## Composition of the control plane

The gateway list merits a line-by-line reading: reasoning parser, function and tool parser, conversation storage, MCP client integration, rate limiting, retries and circuit breakers, per-model policies, and PD serving topologies.

The list treats the agent as a first-class participant rather than an external caller. Rate limiting, retries and circuit breakers normally belong to a business gateway, per-model policy to a configuration service, and PD serving topology is often understood only by operations staff; here they share a layer, which indicates that SGLang regards these capabilities as parts of serving rather than decoration attached to it. Accept that premise and many boundary questions dissolve: tool parsing stops being solely the caller's responsibility and reasoning separation stops being the frontend's regex, because each has a formal location in the control plane.

Configuration convergence is the practical benefit. When the reasoning parser and tool parser exist as a single implementation, changing a model, editing a prompt or adding a tool requires one edit. When implementations are scattered, every change must remain consistent across several locations, and the omission typically surfaces as an incorrect parse on an uncommon branch.

## Routing strategy and cache locality

The experimental/sgl-router README describes a KV-aware, OpenAI-compatible router that can route by worker, by cache and by prefill and decode.

Different request stages have different resource profiles, so a prefill-heavy request and a long decode should not follow the same path. A model usually sits behind several workers, and which worker already holds the matching prefix determines request speed. A cache hit or miss changes the scheduling policy, and PD topology adds another structural layer. Even for one model, polling is insufficient.

This corrects a common assumption: a router is not needed only at scale. As soon as an agent connects to multiple workers, or the same conversation returns to the same prefix repeatedly, routing policy already affects latency. Cache-aware routing also makes load appear uneven: spreading requests as uniformly as possible may leave every worker without a prefix hit, making the whole system slower. Scheduling and balance conflict here, and the policy must state which objective takes priority.

## State and tool boundaries

MCP and conversation storage illustrate the point most clearly. The model is not merely a text generator; it must maintain state across a conversation and hand off at tool boundaries. If multi-turn dialogue and external capability access are managed entirely by the business layer, the usual result is that each team maintains its own conversation storage, tool registry and retry semantics, and those cannot be aligned within a cross-team workflow.

Bringing both into the runtime is an acknowledgement that they are intrinsic to serving rather than by-products of business logic. Whether this is worthwhile depends on where complexity resides: if it comes mainly from generation, a clean inference engine is sufficient; if it lies in the agent workflow — multiple turns, tools, routing and state boundaries — moving these concepts into the runtime saves not a few lines of code but an entire layer of glue with unclear ownership.

Observable signals mark the moment to reconsider the serving boundary: a second tool-parsing implementation appears in business code, or someone asks who configured a particular timeout and no one can answer.

## Key points

- Agent scenarios shift the key objects from tokens to conversation state, tool calls and routing decisions.
- Reasoning parsers, tool parsers, conversation storage and MCP reduce duplicated application logic.
- Cache-aware routing trades balance for prefix hits, so the policy must state objective priority.
- When complexity lives in the agent workflow, formalising state and tool boundaries in the runtime pays well.
- A second tool parser or unclear timeout ownership signals that the serving boundary needs review.
`;export{e as default};