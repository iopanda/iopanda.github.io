var e=`---
title: PydanticAI compared with LangGraph, CrewAI, and the OpenAI Agents SDK
date: 2026-09-03
category: ai-basics
summary: This article compares PydanticAI with three mainstream agent frameworks across engineering contracts, control flow, organisation, and runtime primitives, and defines the boundaries for choosing it.
tags: [ai-agent, framework, pydantic-ai, architecture]
keywords: [framework selection, type contracts, state graph, runtime primitives, engineering complexity, gradual upgrade]
draft: false
---

Framework comparisons usually begin with a feature table: who supports subgraphs, who ships memory, who can run voice. Once flattened, the differences fade and the comparison struggles to support selection. A more informative question is which complexities each framework defers and which problem it solves first. PydanticAI's position follows: it puts the engineering contract first and attaches other capabilities as requirements appear.

The engineering contract here means how explicitly interfaces, dependencies, outputs, capability composition, budgets, and cancellation are defined. PydanticAI's first layer of expression is therefore typed output, dependency types, capabilities, \`UsageLimits\`, and cancellation semantics, with graphs and durable execution as a staged upgrade path. That ordering shapes how the framework looks at the outset.

## Priority of the engineering contract

PydanticAI does not begin by presenting the system as a team or a state graph. It first asks whether interfaces, dependencies, outputs, capability composition, budgets, and cancellation have been engineered. Whether a system suits the framework can be assessed along four dimensions: engineering contract complexity, control-flow complexity, organisational complexity, and runtime primitive complexity. PydanticAI addresses the first dimension; the other three can be added once the contract is stable.

This ordering is the fundamental disagreement with the other three frameworks, and its distinctiveness lies in convergence rather than novelty: the framework acknowledges that the current problem does not yet need a graph or role orchestration, which avoids the maintenance cost of abstractions introduced too early.

## Control-flow orientation against LangGraph

LangGraph starts from state, nodes, edges, and checkpoints, and the placement of interrupts and checkpoints is a primary concern. PydanticAI starts from output objects, dependency injection, capability packaging, budget settings, and the point at which an upgrade becomes justified. The first targets control flow and recovery; the second targets typed components and interface stability.

| Dimension | PydanticAI | LangGraph |
|---|---|---|
| Default language | typed components, dependencies, outputs | state, node, edge, checkpoint |
| Positioning | engineering framework | runtime graph engine |
| Main tension | interface and maintenance complexity | control-flow and recovery complexity |
| Place of graphs | advanced upgrade path | one of the main entry points |

The two are not mutually exclusive. A team that already knows it has complex state transitions and recovery needs moves more directly with LangGraph; a team still establishing a single agent's boundary moves more smoothly with PydanticAI. Graphs are an advanced upgrade path in PydanticAI and a main entry point in LangGraph, which sets the initial learning cost and the stage at which each fits.

## Organisation modelling against CrewAI

CrewAI models roles and tasks: the responsibilities of researcher, writer, and reviewer come first, followed by tasks, crews, and flows. PydanticAI models the service contract: output schema, dependencies, tools, toolsets, capabilities, and \`UsageLimits\`. The first cares about clear roles, clear tasks, and clear process; the second cares about interface stability, clear dependencies, and runtime governance.

A role diagram mirrors human division of labour and reads easily, while an interface diagram maps directly to code and turns more easily into testable components. Where the pain lies in service boundaries and maintainability, PydanticAI's composition is more natural. Where the pain lies in expressing business process and role collaboration, CrewAI's abstraction fits better. Neither is a weak option; they differ in which question they answer first.

## Runtime orientation against the OpenAI Agents SDK

The OpenAI Agents SDK unifies tools, handoffs, guardrails, sessions, tracing, sandbox, realtime, and voice into runtime primitives. PydanticAI unifies output, dependencies, capabilities, \`UsageLimits\`, and cancellation into typed governance. The first is closer to a runtime platform layer; the second to an engineering framework.

| Dimension | PydanticAI | OpenAI Agents SDK |
|---|---|---|
| Primary question | how to write an agent as a maintainable Python component | how to assemble modern runtime primitives in one place |
| Positioning | engineering framework | runtime platform layer |
| Main attraction | contracts, dependencies, testability, gradual upgrades | multi-shape product capability, runtime integration |
| Productisation path | stabilise interfaces, then expand shapes | stabilise shapes, then unify the runtime |

Runtime primitives answer whether the system can be assembled quickly; typed governance answers whether it can keep changing after assembly. The difference is invisible in a demo and concentrated in year two. A system without type contracts must return to every entry point and constrain inputs and outputs again; one with stable contracts can extend its shapes along existing boundaries.

## Selection boundaries and complexity management

PydanticAI is usually a suitable main spine when the project is a Python backend service; pain centres on unstable downstream interfaces, scattered dependencies, and difficult testing; structured output and typed validation are required; and multi-agent work, graphs, and durable execution should arrive gradually.

It is a poor main spine when complex state graphs and recovery are required from day one; the business process centres on strong role collaboration and approval flows; voice, realtime, sandbox, and other runtime capabilities must be complete immediately; or the team's stack is not built around typed Python engineering. LangGraph is then more direct on control flow, CrewAI closer to the business, and the OpenAI Agents SDK quicker to integrate.

The reverse judgements hold. PydanticAI defers to LangGraph because the current tension is interface and dependency boundaries, not the state graph; to CrewAI because the need is code and service boundary stability, not expressing an organisation; to the OpenAI Agents SDK because the gap is type contract strength, not runtime primitives. The claim is about priority, not superiority: PydanticAI addresses engineering maintenance complexity first.

Multi-agent, voice, and realtime interaction produce easy demonstrations, while the typed route expresses a priority order: stabilise output, dependencies, capability composition, budgets, and cancellation before adding graphs, delegation, realtime, and voice. The order does not reduce features; it ties complexity to requirement maturity. Facing engineering and product complexity at once on an unstable boundary concentrates failures at a single point; where the primary tension from day one is state and recovery, a graph framework saves time.
`;export{e as default};