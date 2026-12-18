var e=`---
title: Framework design trade-offs in LangGraph, CrewAI, OpenAI Agents SDK, and PydanticAI
date: 2026-09-03
category: ai-basics
summary: A comparison of LangGraph, CrewAI, OpenAI Agents SDK, and PydanticAI across state machines, primitives, and engineering contracts, focused on default abstractions and fit.
tags: [ai-agent, framework, langgraph, architecture]
keywords: [LangGraph, CrewAI, OpenAI Agents SDK, PydanticAI, control flow]
draft: false
---

When LangGraph, CrewAI, OpenAI Agents SDK, and PydanticAI are compared side by side, the usual approach is a feature grid: tools, multi-agent support, memory, tracing, human review. All four frameworks satisfy most of those items. The grid has limited explanatory value. All four support tool calling, multi-agent setups, memory, tracing, and human intervention, with different degrees of persistence. The real difference is which capability is first-class, which is an extension, which shapes the default mental model, and which must be assembled by the team. LangGraph assumes from the outset that the system being built is stateful, recoverable, and interruptible.

## State-machine language versus organisational language

LangGraph and CrewAI agree on much of the direction. An agent system cannot rely on a single model call; it needs an explicit process, human review, and persistence or recovery semantics. They differ in the vocabulary used to describe the same concern.

| Dimension | LangGraph | CrewAI |
|---|---|---|
| First language | nodes, edges, state, channels | Agent, Task, Crew, Flow |
| Primary intuition | how the system transitions state | how a team organises work |
| Strongest point | control flow, recovery, explicit state | business role expression, process close to organisational semantics |
| Feels like | a runtime kernel | a business automation framework |

If discussions start with where state moves and which step is resumable, LangGraph expresses the problem more naturally. If they start with who researches, who reviews, and who executes, CrewAI is closer to that vocabulary. The former models an agent system as a state machine; the latter models it as a human organisation.

## Primitives versus contracts

The value of OpenAI Agents SDK lies in supplying a complete set of modern agent primitives at once: tools, handoffs, guardrails, sessions, tracing, sandbox, realtime, and voice. These primitives work out of the box and provide a smooth start. LangGraph focuses first on how control flow is organised; its opening questions concern how the state graph is drawn and where resume points sit, rather than which primitives to select.

| Dimension | LangGraph | OpenAI Agents SDK |
|---|---|---|
| Solved first | state graph and recovery | modern agent runtime primitives |
| Multi-agent organisation | composed as part of the graph | handoff and agent-as-tool feel natural |
| Human review expression | interrupt and graph control | human-in-the-loop primitives |
| Core mental model | the system is a graph | the system is a composition of runtime objects |

PydanticAI takes a third path, steadying output contracts and dependency boundaries first: \`output_type\`, \`deps_type\`, capabilities, usage limits, and a gradual upgrade path toward graph and durable execution. LangGraph requires earlier answers to different questions: what the state schema is, which node writes what, where interrupts occur, where checkpoints are placed, and why an edge branches.

| Dimension | LangGraph | PydanticAI |
|---|---|---|
| Steadied first | control flow and recovery semantics | output contracts, dependency boundaries, type system |
| Status of graph | one of the main entry points | an advanced upgrade path |
| First impression for a backend engineer | strong runtime capability | clear engineering contracts |
| Best fit when the main tension is | a complex stateful system | complex interfaces and maintenance cost |

In short, LangGraph attends to whether the system behaves correctly at run time; PydanticAI attends to whether the implementation satisfies its contracts. The two do not conflict, but they start from different premises.

## Default path and complexity threshold

A useful way to understand LangGraph is as a skeleton: it supplies process structure, state transitions, checkpoints, interrupts, and subgraphs. The other frameworks contribute local capabilities in their own directions: CrewAI provides role teams, OpenAI Agents SDK provides modern runtime primitives, and PydanticAI provides typing and dependency governance.

This explains why LangGraph suits the role of main skeleton without necessarily providing the best first experience. A skeleton determines the long-term structure of the system, but it is not as immediately convincing as a feature demonstration.

The selection criteria can therefore be made concrete. LangGraph becomes appropriate when the flow is non-linear and contains lookups, branches, and recovery; when high-risk actions require a human interrupt; when state includes several business fields beyond messages; when the system runs for a long period rather than answering once; when audit, replay, checkpoints, and thread isolation become firm requirements; and when the system must still explain why it reached a step after complexity grows. In those cases LangGraph is less the advanced choice than the choice with fewer later regrets.

## Scope of applicability and the risk of over-design

The reverse judgement is equally necessary. LangGraph is heavy when a single agent with a few tools is sufficient, when the goal is a quick prototype, when the team reasons in roles and tasks rather than state machines, when complexity sits in output contracts and dependency governance rather than control flow, or when a complex state graph is built before the task has been validated. Start with the simplest workable structure and add complexity as needed; the same principle applies here.

Reasons for not choosing another framework should not reduce to defects in that framework. CrewAI may be skipped because the main tension is state recovery and high-risk paths rather than role division. OpenAI Agents SDK may be skipped because the primitives are adequate while control flow is too complex. PydanticAI may be skipped because the first pain point is complex runtime state and the graph is wanted from the start rather than as a later upgrade. Each framework addresses a different and more immediate problem.

A common misreading treats a lower-level abstraction as more general and therefore better. Lower-level abstractions do not suit every team, and the absence of an explicit graph does not imply that a framework cannot support complex systems. What matters is whether the default path is smooth and whether long-term maintenance cost is controlled. Even when two frameworks support tools and human review equally, their expression cost and governance path can differ substantially, and demonstrations are particularly effective at hiding long-term complexity.

The more mature conclusion is usually layered. LangGraph owns the main flow, state, recovery, and interrupts; structured output, dependency governance, role semantics, and modern runtime primitives are introduced through tool layers, node wrappers, surrounding services, or team conventions. Sound selection does not require one framework to solve everything. It places the main skeleton and local capabilities where each belongs.
`;export{e as default};