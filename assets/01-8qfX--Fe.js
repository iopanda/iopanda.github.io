var e=`---
title: Agent framework selection: task shape, control flow, and error cost
date: 2026-09-03
category: ai-basics
summary: Five agent frameworks compared on task shape, control flow and error cost, with criteria for keeping, replacing or migrating a system.
tags: [ai-agent, framework, architecture]
keywords: [agent frameworks, state graph, multi-agent collaboration, output contracts, migration cost]
draft: false
---

By week three, teams often discuss replacing the agent framework: state is scattered across a dozen functions, an approval step has nowhere to attach, and a retry re-pays every earlier call. The READMEs do not help, since tools, memory, guardrails, streaming, multi-agent collaboration, observability and human review appear in all five.

What separates the frameworks is the class of complexity each treats as a first-class citizen: explicit state, abstracted role collaboration, tools and guardrails in one runtime, enforced types and output contracts. Selection reduces to one question: which complexity will the current system fail on first.

## Risk as the selection criterion

Agents fail in several ways: context drifts, tools exceed their authority, agents coordinate without order, output shape changes, long flows cannot resume, guardrails arrive late. Frameworks remove different risks first.

| Primary risk | More natural fit | Reason |
|---|---|---|
| Long flows, branches, recovery | LangGraph | Graphs, state and checkpoints are its home ground |
| Multi-role collaboration | AutoGen / CrewAI | Collaboration model versus business team model |
| Fast integration of modern primitives | OpenAI Agents SDK | tools, handoffs, guardrails, sessions, tracing in one box |
| Typed Python contracts, dependencies | PydanticAI | Types, dependencies, capabilities, usage limits |

The table matches risk to design centre, not ranking; if the risk is misjudged, later API comparisons are irrelevant.

## Three decisive dimensions

Task shape: a single agent with a few tools is close to a light application, where OpenAI Agents SDK or PydanticAI suffices; role-based automation suits CrewAI; long flows with branches and interruption points suit LangGraph; multi-role research or an inherited collaborative system suits conversational AutoGen.

Control flow: pre-orchestrated processes favour a workflow engine or typed SDK; flows that fork, pause and resume at runtime favour an explicit state graph; role specialisation rather than state recovery favours CrewAI or AutoGen; simple flows wanting tools, handoffs, guardrails and sessions together favour OpenAI Agents SDK. Complexity argues against implicit prompt-driven collaboration; simplicity argues against heavy orchestration. Anthropic's guidance agrees: work expressible as a workflow should not start fully autonomous.

Error cost: low-cost cases such as general Q&A can optimise for speed; medium-cost cases such as internal analysis need contracts, logging and tracing; high-cost cases such as writes, grades, finance or private data need permissions, human review, explicit control flow and rollback. High cost with a long flow calls for explicit boundaries; inside an approval process, CrewAI's Flow or another explicit pipeline; a short high-cost flow tolerates a light SDK if guardrails, human review and session isolation are added deliberately. Language stack, governance and migration pressure matter only when these dimensions are close.

## Cross-framework comparison

| Framework | First-class citizen | Strongest at | Biggest cost | Best for | Least suitable for |
|---|---|---|---|---|---|
| LangGraph | Graphs, state, recovery, review | Explicit long flows | Heavy modelling for small tasks | Complex processes, approvals, durable state | Agents with one or two steps |
| AutoGen | Multi-agent conversation and events | Low-friction role collaboration | Maintenance mode; risky for greenfield work | Teaching, research, legacy maintenance | Long-term backbone for new projects |
| CrewAI | Role teams and flows | Business semantics for role work | Many layers; unproven design feels heavy | Clear org charts and division of labour | Single agents without role specialisation |
| OpenAI Agents SDK | tools, handoffs, guardrails, sessions, tracing | Unified primitives, fast shipping | Weaker for complex state graphs | Multi-surface, multimodal products | Systems dominated by state recovery |
| PydanticAI | Types, dependencies, contracts, capabilities | Python engineering discipline | Advantages shrink without types | Python backend teams, testing | Quick prototypes |

A team worried about opaque long flows should start with LangGraph; about uncontrolled role collaboration, with CrewAI then AutoGen; about assembling runtime infrastructure by hand, with OpenAI Agents SDK; about unstable output and untestable code, with PydanticAI. Systems already built on AutoGen warrant a migration assessment, not an immediate rewrite.

## Typical scenarios

A course teaching assistant uses one agent with retrieval, grade and rule tools; high-risk requests need human review, and session isolation and audit cannot be omitted. The tension is tools, safety, sessions, contracts and audit, pointing to OpenAI Agents SDK or PydanticAI; LangGraph fits once approval steps and a real state machine appear.

An internal report pipeline is the opposite: tasks pass through collection, drafting, review, approval and publication, may fail, pause or roll back, and must be traceable. The difficulty is state and control flow, not role count, so LangGraph fits.

Sales and operations automation has roles close to the business process, where Crew and Flow read more naturally. A Python backend team building a structured service faces complexity from engineering governance, not agent count, and should weigh PydanticAI's typing, dependency injection and testing.

## Staged selection and migration

Not every project needs a heavy framework. Where the task is unproven, involves one or two tool calls, has no long-lived state or approval flow, and needs no clear tracing or session isolation, a minimal loop is cheaper. A framework amplifies existing structure: clarity yields productivity, confusion confusion.

Migration is an adjustment as complexity grows: a loop becoming a complex state machine moves to LangGraph; a single agent becoming role-team automation, to CrewAI; a prototype becoming a typed service moves to PydanticAI; existing AutoGen systems are re-evaluated against actual complexity. Selection should therefore consider the likely six-month migration target: whether state can be extracted, tool boundaries are clean, contracts explicit, and audit and tracing portable.

Common misjudgements: treating star counts as architectural evidence; assuming multi-agent design is inherently more advanced, although collaboration justifies its complexity only with genuine specialisation; and mismatching framework weight to error cost in either direction.

## Key points

- Selection depends on primary complexity, which no feature list distinguishes.
- Task shape, control flow and error cost settle most decisions.
- Low-complexity projects should start with a minimal loop, treating the framework as a migration-capable stage.
`;export{e as default};