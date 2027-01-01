var e=`---
title: PydanticAI's type system, dependency injection, and output contracts
date: 2026-09-03
category: ai-basics
summary: How PydanticAI treats an agent as a maintainable backend component through structured outputs, typed dependencies, and composable capabilities.
tags: [ai-agent, framework, pydantic-ai, typed-output]
keywords: [structured output, dependency injection, output contract, capabilities, type system]
draft: false
---

Three months after an agent ships, a frontend engineer asks why a particular response came back as plain text instead of JSON. Inspection shows three downstream services each carrying its own \`json.loads\` inside a \`try/except\`, plus a regex added to extract braces from prose. By that point the source of the problem is no longer model capability. It is the absence of a verifiable contract at the system boundary.

PydanticAI starts from that position. Its documentation places \`structured output type\`, \`dependency type constraint\`, and \`capabilities\` alongside instructions and tools, and states that an agent should be reusable like a FastAPI app. That framing is the framework's position: not a faster demo, but an agent maintained as a backend component.

## The agent as a backend component

An agent contains instructions, tools, an output type, a dependency type, a model, model settings, and capabilities. This list reads more like a service definition than a feature sheet.

Python backend teams recognize this vocabulary. Type hints, dependency injection, middleware, and interface boundaries have recurred for a decade in FastAPI and RPC documentation; a first read of PydanticAI feels slightly misplaced, resembling AI integration into backend engineering more than another agent SDK. The source file \`pydantic_ai_slim/pydantic_ai/agent/abstract.py\` supports that reading: the runtime surface centers on \`run()\`, \`run_sync()\`, \`run_stream()\`, \`run_stream_events()\`, and \`iter()\`, with types, outputs, and event streams central to the interface.

## Output contracts before prompts

The most common failure in an agent prototype is not insufficient reasoning. A downstream system expects JSON and receives half a paragraph; or the structure is right but a field type is wrong; or the model returns text and a tool call in the same turn, leaving the system unsure which to trust. Output wobbles, and business code accumulates defensive logic.

Making \`output_type\` a first-class abstraction concedes that an agent answers to downstream systems, not only to human readers. That stance defines its fit: extraction, classification and tagging, intermediate artifacts in multi-step flows, and any result a program must consume directly. What these share is a result used by code rather than read once and discarded.

This differs from "return JSON" in a prompt. The latter is a request; the former is a contract. A failed request is retried, while a failed contract is intercepted by validation. A validation layer catches malformed output so downstream services need not each implement parsing and fallbacks, and errors surface at the system boundary instead of spreading through business logic.

## Dependency types and run context

Listing a dependency type constraint beside tools and output is unusual in agent framework documentation. A real agent enters production with runtime dependencies: a database client, an HTTP client, the current user identity, an audit logger, a cache, a retriever, and feature flags. Reaching them through closures or global singletons is convenient short-term, at the cost of hard-to-mock tests, invisible specialist-to-specialist dependencies, and new team members who can only guess at the call graph.

\`deps_type\` pulls those dependencies into the type and the run context, turning the agent into a component with declared dependencies; the type serves as both validator and dependency list. A side effect is that the agent becomes harder to change casually: adding a dependency changes the type, and changing the output changes the schema. That constraint exposes modification cost during type checking rather than deferring it until production returns malformed data.

## Capabilities and composition boundaries

\`capabilities\` follows the same direction at a coarser grain: reusable bundles that combine tools, hooks, instructions, and model settings into one unit. This differs from a flat plugin list. A coding-agent capability usually brings not merely a few tools but a cluster of behaviour covering file access, shell execution, repository context, planning, sub-agents, and context management; what a developer adds is often a set of constraints rather than a feature point.

The abstraction suits real complexity and imposes governance requirements: unclear capability boundaries make tracing and diagnosis harder, and packing too much behaviour into one capability loses failure attribution. Composability depends on stable boundaries and single responsibilities.

## Run interfaces and consumption layers

| Interface | What it suits |
|---|---|
| \`run()\` | ordinary async completion |
| \`run_sync()\` | sync scripts and simple backends |
| \`run_stream()\` | users watching results arrive |
| \`run_stream_events()\` | visibility into tool calls and process |
| \`iter()\` | driving or inspecting the run step by step |

The list looks fussy but encodes a mature judgement: an agent's result has several consumption modes. Callers may need only the result, display it as it is generated, inspect the tool-call trail, or drive the run step by step; the interfaces make those layers explicit rather than redundant. Choosing one depends on who consumes the result: a scheduled job needs only \`run_sync()\`, a chat interface needs streaming, and troubleshooting needs an event stream rather than a final answer. Compressing these into one return value forces every caller to compromise.

## Priority differences and boundaries

| Framework | What it stabilizes first | Where PydanticAI differs |
|---|---|---|
| OpenAI Agents SDK | modern runtime primitives | it locks types and dependency contracts earlier |
| LangGraph | state graphs and recovery | it locks component interfaces earlier |
| CrewAI | roles and business flow semantics | it locks backend engineering boundaries earlier |
| AutoGen | multi-agent collaboration patterns | it locks single-system quality earlier |

PydanticAI rarely asks first how smart the system looks; it asks whether the code can be maintained for years. That orientation is easy to misread: a correct structure is not a correct business judgement; globals work briefly but complicate testing and governance; overloading a capability makes tracing harder; and treating several run interfaces as duplication ignores the consumption layers they represent. Assuming it targets Python hobbyists is another misreading; it addresses long-term maintenance.

When a team is stuck with unstable output, scattered dependencies, hard-to-test code, and parsing fallbacks, tightening the contract is usually more cost-effective than introducing multi-agent collaboration. Scaling collaboration on unstable boundaries only replicates the same instability across more roles. The route begins to look insufficient once the dominant problem shifts to complex control flow, long-lived recovery, or large-scale role coordination—the point to discuss graphs and durable execution.
`;export{e as default};