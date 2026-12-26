var e=`---
title: OpenAI Agents SDK core primitives and runtime design
date: 2026-09-03
category: ai-basics
summary: An analysis of why OpenAI Agents SDK treats tools, handoffs, guardrails, sessions, and tracing as one layer of infrastructure, and how it defines an agent as a runtime unit.
tags: [ai-agent, framework, openai-agents-sdk, runtime]
keywords: [agent runtime, controlled delegation, handoff, tool boundary, structured output]
draft: false
---

A first agent demo usually runs in two hundred lines. By the time it approaches production, the code has acquired another layer: an adapter that pushes tool results back into the message list, a retry wrapper, a callback that waits for human confirmation, a logger that records each turn's input and output, and a module that persists conversations to a database. None of these components belongs to the agent itself, yet none can be avoided.

OpenAI Agents SDK bases its design on this observation: these components are not temporary needs of individual projects but shared infrastructure for modern agent systems. The SDK therefore does not aim to send prompts faster. It aims to remove an entire layer of runtime glue.

## The agent as a runtime unit

In \`src/agents/agent.py\`, \`AgentBase\` defines top-level fields including \`name\`, \`handoff_description\`, \`tools\`, \`mcp_servers\`, and \`mcp_config\`, together with handoff handling, tool name reservation, model settings, and streaming logic beneath. These fields jointly indicate that the agent defined here is not an anonymous function call.

| Field | Meaning |
|---|---|
| \`name\` | The agent has an identity, identifiable in logs and traces |
| \`handoff_description\` | It may become another agent's specialist and must state its area of expertise |
| \`tools\` / \`mcp_servers\` | The external world it can reach; its capability surface is defined here |
| \`mcp_config\`, model settings | It carries an independent runtime configuration rather than sharing one model globally |

In other words, the agent is designed from the outset as an execution unit that can run independently, receive delegation, connect to tools, and be observed. A class that combines identity, capability surface, delegation semantics, and runtime configuration treats those four properties as attributes of one object.

Without this design, a project accumulates agent definitions that differ only in name, along with external conventions recording that one agent may access the database and another may not be invoked by other agents. Conventions that do not enter the code are difficult for later maintainers to honour.

## Tools as system boundaries

The hard part of a tool in an agent system was never whether it can be called. The questions that matter are whether the input schema is strict enough, whether failures can be attributed, whether the result can drive the next round of reasoning, whether the call has side effects, and whether it must pass a guardrail first. None of these belongs to the category of writing an ordinary Python function.

The SDK promotes the tool to a runtime boundary: it provides a tool input schema, tool state, tool guardrails, and the ability to wrap an agent as a tool for a caller above it. The concern is whether the system boundary still holds once the model leaves the chat box through a tool.

Teams capable of writing tool functions may still be unwilling to ship an agent because the functions run while the boundary has not been defined. Once a tool can write to a database, send a message, or modify a file, an incorrect call is no longer merely a wrong answer; it leaves a trace that cannot be undone. Tool boundaries are risk boundaries. Demonstrations usually ignore this; the first production incident makes it clear.

## Controlled delegation

Multi-agent systems admit two markedly different designs. One lets several roles converse and be led by whichever sounds most convincing. The other specifies in advance who hands work to whom and when. OpenAI Agents SDK chooses the latter and provides two primitives for it.

Agent-as-tool treats a specialist as a capability invoked by a caller. The caller retains control and owns the final delivery. A handoff transfers control, and the specialist completes the remainder of the turn according to its own instructions.

Compared with the role-playing conversations of AutoGen, controlled delegation offers concrete advantages: collaboration relationships are written in code rather than dialogue, expertise boundaries are visible, traces show who took over and when, and the resulting system is easier to productise and govern. Multi-agent collaboration thereby moves from a conversational paradigm to a runtime paradigm.

The main problem with group chat is unpredictability: the same input may resolve in four rounds today and still be under discussion tomorrow, while a product needs a given class of question to follow a fixed path. Predictability matters more than peak performance.

## Structured output and event traces

The top of \`agent.py\` also depends on helpers such as \`ensure_strict_json_schema\`. Behind this lies a clear trend: agent output is increasingly less free text and more structured data consumed by downstream systems. A schema is therefore no longer an optional enhancement but part of the runtime infrastructure. Output constraints are a system contract rather than interface etiquette.

Tracing holds the same status. In the source tree, \`src/agents/tracing/\` is a separate directory containing spans, traces, processors, setup, provider, and logger. This indicates that a trace is not a debugging attachment: one agent run is an event chain that can be segmented, correlated, and processed, and only when it is treated as a first-class concept do multi-agent routing, handoffs, tools, and guardrails become debuggable.

## Scope of applicability and composition

Several misconceptions are common here: assuming that having multiple agents implies the ability to design a multi-agent system, when unclear delegation still produces chaos; treating a tool only as a capability and overlooking that it is also a risk outlet; confusing handoff with tool, where the former transfers control and the latter invokes a capability, until the trace becomes unreadable; assuming that adding tracing makes a system debuggable without deciding which event types matter; and treating a unified runtime as universal.

Compared with comparable frameworks, the difference lies in the problem each one addresses first:

| Framework | First language | Orientation of OpenAI Agents SDK |
|---|---|---|
| AutoGen | role conversations | controlled delegation rather than free dialogue |
| CrewAI | role teams and business processes | general runtime primitives rather than business semantics |
| LangGraph | state graphs | primitive composition rather than explicit graph modelling |
| PydanticAI | type contracts and capabilities | a unified runtime experience rather than type system first |

A complete primitive set solves how capabilities are combined; it does not solve how complex state is modelled and recovered. If the principal difficulty is specialist routing, tool integration, multi-turn sessions, input and output validation, and tracing, an integrated runtime yields clear benefits. If the difficulty is long branching flows, node-level pause and resume, shared-state aggregation, and approval chains, explicit control flow usually matters more than the number of primitives.

Primitive count is not a measure of sophistication; the question is which complexity overwhelms the system first. When the main tension is state graphs and recovery, a graph-oriented framework remains the better tool, not as a defect of the SDK but as a problem it targets elsewhere.
`;export{e as default};