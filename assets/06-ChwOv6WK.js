var e=`---
title: Architectural positioning of the OpenAI Agents SDK against LangGraph, CrewAI, and PydanticAI
date: 2026-09-03
category: ai-basics
summary: A comparison of four agent frameworks by the complexity each addresses first, and the conditions under which the OpenAI Agents SDK is the better fit.
tags: [ai-agent, framework, openai-agents-sdk, architecture]
keywords: [runtime primitives, state graphs, type contracts, framework selection, control flow]
draft: false
---

Framework selection often degrades into a preference vote: some favor graphs, some role divisions, others type annotations. The loudest voice wins, and months later the team pays the integration cost. What separates these four frameworks is not feature-list length but the question each raises first. The OpenAI Agents SDK starts neither from state graphs nor role teams nor type contracts. It asks whether the runtime parts modern agent products repeatedly need can be supplied as one coherent set.

That difference defines the coordinates for selection. Runtime primitives, control flow, business organization, and engineering contracts belong to different layers of complexity, and frameworks differ in which layer they treat as the first problem.

## Default vocabulary and first questions

The OpenAI Agents SDK vocabulary includes tools, handoffs, guardrails, sessions, tracing, sandbox, realtime, and voice. This vocabulary did not grow out of state graphs, role teams, or type contracts. It was distilled from actions that recur in product runtimes. Its distinctiveness is not any single feature but the compression of common runtime parts into one development language.

LangGraph's vocabulary is state, node, edge, checkpoint, interrupt, and subgraph, addressing how a system runs, pauses, and resumes. CrewAI's vocabulary is roles, tasks, crews, and flows, modeling ownership and handover order. PydanticAI's vocabulary is output_type, deps_type, capabilities, and usage limits, with incremental upgrades toward graph and durable execution; it treats an agent as a Python component maintained for years.

## Against LangGraph: runtime primitives versus state graphs

LangGraph reads as the skeleton of a system runtime: it answers how the system turns, stops, and resumes.

| Dimension | OpenAI Agents SDK | LangGraph |
|---|---|---|
| Default language | runtime primitives | state graph |
| Closer to | a product runtime substrate | a control-flow and recovery kernel |
| Strongest contradiction addressed | primitive assembly complexity | state and recovery complexity |
| Typical first diagram | triage, specialists, tools, sessions | states, nodes, checkpoints |

LangGraph prioritizes how the system runs; the OpenAI Agents SDK prioritizes which standard parts a product runtime needs. When branching is sparse and state is limited, graph structure adds little. When branching is complex and explicit interruption and recovery are required, the control a state graph provides is hard to reproduce by composing primitives.

## Against CrewAI: runtime expression versus business organization

CrewAI models who owns what and in what order work is handed over, so collaboration becomes crew, task, and role. The OpenAI Agents SDK starts from standard runtime parts, so collaboration becomes handoff and agent-as-tool. The difference is the vantage point: CrewAI cares about business roles and process expression; the SDK about uniform behavior across runtime parts.

The dividing line follows the team's pain. If it is unifying many entry points, specialists, tools, and sessions, the SDK answers more directly. If it is expressing responsibility and handover order, CrewAI is more natural. Misuse is concrete too: forcing a sequential process into handoff shapes yields entities named specialist that execute in order; fitting technical primitives into a crew-and-task narrative forces vocabulary translation before every discussion.

## Against PydanticAI: unified runtime versus typed engineering

PydanticAI treats an agent as a Python component under long-term maintenance and prioritizes type and dependency boundaries. One is closer to a public substrate that gets a product running; the other to an engineering substrate that keeps a service stable. The difference lies in priority, not quality.

The difference appears as a system expands. Extending a well-tested PydanticAI service to serve web, voice, and a workbench at once does not worsen its type system; the external requirements change. New entry points bring new session semantics, approval points, and observability demands that the typed view does not cover. The reverse is equally revealing: hand a fast-moving runtime product to a team strict about data consistency, and they ask for contracts first.

## A complete primitive set as its own route

When tools, handoffs, sessions, and tracing appear together, the reflex is to call it more features. A complete primitive set instead represents a coherent route: unify the agent runtime structures product systems use most, reduce cross-library glue, and give debugging, approval, sessions, specialists, and sandboxes one shared vocabulary. It saves not a few conditionals but an entire layer of platform integration complexity.

The signals become actionable there. The SDK fits when the goal is a product rather than a backend flow; when multiple specialists are needed without a complex state graph; when unified sessions, guardrails, and tracing are required; when voice, realtime, sandbox, and MCP runtimes are needed; or when the team would rather not assemble a modern agent runtime. Conversely, when the main contradiction is explicit state recovery, business roles and task organization, or typed output boundaries, another framework matches better. A team needing one agent and a few tools has no reason to adopt a whole runtime.

## Fit conditions and hybrid architectures

A defensible selection memo explains the three rejections from this vantage point. It rejects LangGraph because the main pain is product runtime glue and the near-term goal is assembling tools, sessions, guardrails, specialists, and sandbox. It rejects CrewAI because the main pain is multi-shape runtime, where uniformity matters more than role narrative. It rejects PydanticAI because the problem is not the typed contract but getting capabilities into a unified runtime quickly, with voice, realtime, sandbox, and hosted MCP support.

| Dimension | OpenAI Agents SDK | LangGraph | CrewAI | PydanticAI |
|---|---|---|---|---|
| First question | which parts the product runtime needs | how state is modeled and recovered | how roles and tasks are organized | how contracts and dependencies hold |
| Strongest draw | multi-shape capability, fast | long flows that stay controllable | direct business semantics | engineering maintainability |
| When to skip it | stuck on state machines or typed contracts | stuck on runtime glue | stuck on generic primitives | stuck on multi-surface shapes |

Complexity is layered: runtime infrastructure forms one layer, explicit control flow or business structure another. Mature architectures usually mix them, using the OpenAI Agents SDK to unify the behavior of tools, sessions, guardrails, sandbox, and voice, with process design and approval policy above. Selection should focus on which layer must stabilize first. The answer changes with product stage, and framework mistakes come from misjudging the dominant complexity.
`;export{e as default};