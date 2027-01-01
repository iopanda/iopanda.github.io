var e=`---
title: Graph Execution, Durable Execution, and Gradual Escalation
date: 2026-09-03
category: ai-basics
summary: An analysis of PydanticAI's graph execution model, durable execution interfaces, and run observability, and of the case for escalating complexity only when requirements demand it.
tags: [ai-agent, framework, pydantic-ai, graph, durability]
keywords: [durable execution, state graph, gradual escalation, run observability, usage limits]
draft: false
---

PydanticAI exposes a typed agent interface, yet its internal execution model is a node-based graph. \`_agent_graph.py\` depends directly on \`pydantic_graph\` — \`BaseNode\`, \`Graph\`, \`GraphBuilder\`, and \`GraphRunContext\` — defines \`GraphAgentState\` and \`GraphAgentDeps\`, and handles event streams, tool calls, the history processor, cancellation, and continuation in one place. The strength of the implementation contrasts with the restraint of the documentation: complexity is carried internally, while defaults stay light.

## Internal execution model

A run does not end merely because the model stops calling tools. A model may return text and a tool call in the same turn, or the stream may be interrupted midway. \`EndStrategy\`, whose values are \`early\`, \`graceful\`, and \`exhaustive\`, coordinates the order in which output tools and function tools execute and how the run terminates, keeping the end condition out of scattered branches.

The internal worldview follows from this: an agent run is a node-driven, interruptible, streamable, and composable execution graph rather than a linear function call. The framework does not expose that complexity on the first step; it retains the full machinery internally and offers a simple interface by default.

## Graph as an upgrade option

The graph documentation is direct: graphs are powerful but heavier, should not be adopted for novelty, and should come after other multi-agent approaches have been considered. The wording is itself a design statement. Simple problems deserve simple abstractions, and graphs enter when complexity has genuinely accumulated.

This position contrasts with graph-first frameworks:

| Framework | Role of the graph | Default guidance |
|---|---|---|
| LangGraph | primary entry point | model the system as a state graph |
| PydanticAI | advanced upgrade path | begin with a typed agent and escalate as complexity grows |

The two routes are not mutually exclusive; they reflect different starting points. A project that faces complex control flow from day one is served more directly by a graph-first framework. A project that must first establish the engineering boundary of a single agent and then extend it finds the typed route more natural.

## Durable execution interface

\`set_agent_graph_sleep()\` in \`_agent_graph.py\` lets a durable execution framework replace the default sleep implementation so that waiting logic fits a recoverable workflow. The current implementation defaults to \`anyio.sleep\`; earlier versions used \`asyncio.sleep\`. The detail matters because demo code only needs to sleep, while a recoverable workflow must handle replay after sleep, avoid wasting activity time, and know where to resume after a process restart.

The official durable execution documentation lists Temporal, DBOS, Prefect, and Restate, and describes durable agents as surviving transient API failures, application restarts, long-running asynchronous work, and human approval. Three implications follow: agents eventually enter the world of workflow reliability; durability should not be bound to a single platform; and developers should be able to add a heavier execution engine incrementally on top of an API they already know. Continuation and stream-interruption state follow the same reasoning: how a broken stream resumes, how the final result is settled when a tool call and an answer arrive together, and whether cancellation reaches the whole run tree.

## Run observability

Beyond the final result, the run interfaces in \`abstract.py\` observe the entire run by node and event through \`iter()\` and \`run_stream_events()\`. The design acknowledges two realities: complex agents need to be observed, not merely invoked; and engineering teams care about more than the final answer, including process events, tool calls, usage, node-level debugging, cancellation, and teardown semantics.

Debugging shows why this matters. When a user reports a wrong answer, the final answer alone only exposes that text; the event stream shows what was retrieved, why the evidence was judged insufficient, and the step where the run began to drift. The run interface has offered a process view from the start, which is why it connects naturally to graph execution and durable execution.

## Budget boundaries and escalation order

The multi-agent documentation mentions \`UsageLimits\`, covering \`cost_limit\`, \`request_limit\`, \`total_tokens_limit\`, and \`tool_calls_limit\`. The design acknowledges a fact that is often ignored: a system not only fails, it also consumes budget. With delegate agents, multiple models, graph-based control flow, and tool-heavy runs, cost and retry budgets need to be first-class runtime capabilities rather than something discovered on an invoice after deployment.

For real teams, the escalation order is roughly this: start with a typed agent, add capabilities, add event streams and observability, introduce graph execution when control flow requires it, and connect a durable backend when long-running tasks and human steps appear. Complexity is introduced in step with requirement maturity. Several misreadings should be avoided: an internal graph does not mean every project should start with graphs; a typed agent is not a permanent answer, and an upgrade is required once control flow, recovery, and human review become the main contradiction; durability is a matter of framework interfaces and should be anticipated; watching only accuracy while ignoring cost overlooks that runaway behaviour appears in usage first; and treating gradual escalation as incomplete functionality misses the engineering restraint behind it.
`;export{e as default};