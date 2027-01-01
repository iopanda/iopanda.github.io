var e=`---
title: Task handoff and capability delegation: ownership boundaries and the MCP tool ecosystem
date: 2026-09-03
category: ai-basics
summary: Comparing handoffs with agents as tools on ownership of a turn, and how MCP turns tools from in-process functions into a boundary protocol.
tags: [ai-agent, framework, openai-agents-sdk, handoffs, mcp, multi-agent]
keywords: [task handoff, agent as tool, model context protocol, ownership boundary, controlled delegation]
draft: false
---

The central design question in a multi-agent system is ownership of control, not the number of agents: which agent receives input at each moment, which produces the final answer, and how context and guardrails move with control. The OpenAI Agents SDK documentation describes two patterns, agents as tools and handoffs, which correspond to controlled delegation and task transfer. MCP extends tool definitions from in-process functions to a cross-boundary protocol. This section addresses responsibility structure, control transfer, and the tool ecosystem.

## Two forms of takeover

In the agents-as-tools pattern, the manager keeps control and invokes a specialist as a tool, then integrates the results. In the handoffs pattern, a triage agent transfers the current turn to a specialist, which completes the remaining work. The difference lies in responsibility structure: in the first, the upper layer owns the final output; in the second, the upper layer owns only routing.

| Pattern | Mechanism | Suitable when |
|---|---|---|
| Agents as tools | the manager keeps control and invokes a specialist as a tool | one upper layer must unify results, guardrails, and output |
| Handoffs | triage transfers the current turn to a specialist, which finishes the work | the specialist must genuinely inherit context and instructions |

Under agent-as-tool, guardrails, sessions, and output format can be unified at the upper layer. Under a handoff, the active agent changes and the outer guardrail no longer covers the turn by default. Mixing the two without distinction produces unclear specialist roles, unexplainable role relationships in traces, muddled session and memory boundaries, and unassigned accountability when failures occur.

## Four criteria for the ownership boundary

The literature reduces the difference to four criteria. A specialist that completes a clearly scoped subtask provides bounded help. Control should be transferred in full only when routing is itself part of the task, which is explicit takeover. Who takes over and who returns must be identifiable in the trace, which is traceability. In manager mode, guardrails, sessions, and final output are easier to control centrally, which is a shared control surface.

An operational test is straightforward. If a specialist supplies material behind the scenes and its output should never reach the user directly, treat it as a tool. If from some point onward the instructions, context, and tone should belong to another agent, treat it as a handoff. A system that appears to need both properties usually indicates incomplete task decomposition.

## Manager mode and tool-form delegation

When a system needs several specialists but should not expose them to users, agents as tools is the natural fit. A router receives all requests, invokes a course-question specialist, a grade-lookup specialist, and a policy specialist, and still assembles the final reply itself.

The benefit is uniformity: output style, outer guardrails, and session boundaries are constrained by the upper layer, and specialists concentrate on narrow tasks. The cost is equally clear: the manager's prompt grows heavier, the router becomes a central coordination point, and scheduling complexity rises with each added specialist.

One detail is easy to overlook: an agent-as-tool can carry a schema just as an ordinary tool can. Since the specialist is invoked as a capability, its input and output need a structured contract. Wrapping an agent as a tool does not demote it to a function — it retains its instructions, its own tools, and its model configuration.

## Handoffs and routing

Handoffs fit a different problem: the current turn genuinely requires a specialist acting under its own instructions, which is a transfer of ownership rather than assistance. Ordinary course questions are handled by the teaching assistant agent. Once a request is recognized as a grade lookup, it is handed to the grade specialist, whose permissions are narrower but stronger and which carries its own guardrails through the turn.

Compared with agents as tools, this pattern resembles routing rather than expert consultation. The documented recommendation is to use agents as tools for clearly scoped subtasks and handoffs for routing and ownership of the current turn.

After a handoff the active agent changes, the outer guardrail no longer automatically covers the turn, and the wording the user perceives may shift. If the specialist's permissions are narrower but stronger, identity verification must occur at the moment of transfer rather than when it begins querying data. Handoff entry points should therefore stay narrow: explicit conditions, one target at a time, and the ability to recover control after transfer.

## MCP and the system boundary

Tool support in the SDK is not limited to local functions. MCP appears extensively in the documentation and examples: filesystem examples, remote servers, HTTP/SSE transport, \`MCPServerManager\`, \`MCPUtil.get_all_function_tools\`, approval callbacks, and hosted MCP connectors. This indicates a changed assumption about the tool world: agents connect to a standardized tool ecosystem, tools may be deployed remotely, calls may require approval, and tool lists may need filtering and lifecycle management. This adds an entire engineering layer beyond ordinary function calling.

For developers, the benefit is less duplicated glue and more consistent tool interfaces. For architects, tools move from in-app implementation to platform capability; their lifecycle, permissions, approval, and remote access become architectural concerns. MCP is therefore both a tool protocol and a system boundary protocol.

| Framework | Default multi-agent orientation | Positioning |
|---|---|---|
| AutoGen | role dialogue and event propagation | emphasizes explicit delegation and takeover |
| CrewAI | role teams and task division | emphasizes runtime-level delegation and specialist ownership |

Two misconceptions about MCP should be dismissed. Adopting MCP does not remove the need to design permissions: a standardized interface does not standardize security, and a remote tool can still write to a database or send mail. MCP should also not be understood as a plugin marketplace; its focus is how the boundary between the agent and the outside world is described, approved, and filtered. Accordingly, triage in this topology acts as a dispatcher: it determines when, under what conditions, and to whom control transfers, rather than performing classification. The real difficulty in multi-agent systems is not the number of specialists but whether every transfer of control can be explained.
`;export{e as default};